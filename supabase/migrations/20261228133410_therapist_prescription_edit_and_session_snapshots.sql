-- Keep the constraints and reference that an assessed session actually used.
alter table public.sessions
  add column if not exists prescription_snapshot jsonb;

update public.sessions s
set prescription_snapshot = jsonb_build_object(
  'title', e.title,
  'instructions', e.instructions,
  'patientInstructions', p.patient_instructions,
  'exerciseType', e.exercise_type,
  'affectedSide', e.affected_side,
  'cameraView', e.camera_view,
  'constraints', p.constraints,
  'referenceMotionId', p.reference_motion_id
)
from public.prescriptions p
join public.exercises e on e.id = p.exercise_id
where s.prescription_id = p.id and s.prescription_snapshot is null;

create or replace function public.update_shoulder_abduction_prescription(
  p_prescription_id uuid,
  p_patient_id uuid,
  p_title text,
  p_instructions text,
  p_patient_instructions text,
  p_constraints jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_exercise_id uuid;
  v_rules jsonb;
begin
  if v_actor is null or not exists (
    select 1 from public.profiles p where p.id = v_actor and p.role = 'therapist'
  ) then raise exception 'A provisioned therapist account is required.' using errcode = '42501'; end if;
  if p_title is null or length(btrim(p_title)) not between 3 and 120
     or p_instructions is null or length(btrim(p_instructions)) not between 8 and 3000
     or p_patient_instructions is null or length(p_patient_instructions) > 3000
     or jsonb_typeof(p_constraints) is distinct from 'object' then
    raise exception 'Prescription details are invalid.' using errcode = '22023';
  end if;
  if not (p_constraints ?& array['targetMinDegrees','targetMaxDegrees','targetToleranceDegrees','prescribedMaxDegrees',
      'maxTorsoDeviationDegrees','maxElbowFlexionDegrees','repetitions','sets','holdDurationMs','rules'])
     or jsonb_typeof(p_constraints->'targetMinDegrees') is distinct from 'number'
     or jsonb_typeof(p_constraints->'targetMaxDegrees') is distinct from 'number'
     or jsonb_typeof(p_constraints->'targetToleranceDegrees') is distinct from 'number'
     or jsonb_typeof(p_constraints->'prescribedMaxDegrees') is distinct from 'number'
     or jsonb_typeof(p_constraints->'maxTorsoDeviationDegrees') is distinct from 'number'
     or jsonb_typeof(p_constraints->'maxElbowFlexionDegrees') is distinct from 'number'
     or jsonb_typeof(p_constraints->'repetitions') is distinct from 'number'
     or jsonb_typeof(p_constraints->'sets') is distinct from 'number'
     or jsonb_typeof(p_constraints->'holdDurationMs') is distinct from 'number'
     or (p_constraints->>'targetMinDegrees')::numeric not between 0 and 180
     or (p_constraints->>'targetMaxDegrees')::numeric not between 10 and 180
     or (p_constraints->>'targetToleranceDegrees')::numeric not between 0 and 45
     or (p_constraints->>'prescribedMaxDegrees')::numeric not between 0 and 180
     or (p_constraints->>'maxTorsoDeviationDegrees')::numeric not between 0 and 90
     or (p_constraints->>'maxElbowFlexionDegrees')::numeric not between 0 and 180
     or (p_constraints->>'repetitions')::integer not between 1 and 100
     or (p_constraints->>'sets')::integer not between 1 and 20
     or (p_constraints->>'holdDurationMs')::integer not between 0 and 60000
     or (p_constraints->>'targetMinDegrees')::numeric > (p_constraints->>'targetMaxDegrees')::numeric
     or (p_constraints->>'targetMaxDegrees')::numeric > (p_constraints->>'prescribedMaxDegrees')::numeric then
    raise exception 'Prescription movement limits are outside the supported range.' using errcode = '22023';
  end if;
  if (p_constraints ? 'minSpeedDegreesPerSecond' and (jsonb_typeof(p_constraints->'minSpeedDegreesPerSecond') is distinct from 'number'
        or (p_constraints->>'minSpeedDegreesPerSecond')::numeric not between 0 and 360))
     or (p_constraints ? 'maxSpeedDegreesPerSecond' and (jsonb_typeof(p_constraints->'maxSpeedDegreesPerSecond') is distinct from 'number'
        or (p_constraints->>'maxSpeedDegreesPerSecond')::numeric not between 0.0001 and 360))
     or (p_constraints ? 'minSpeedDegreesPerSecond' and p_constraints ? 'maxSpeedDegreesPerSecond'
         and (p_constraints->>'minSpeedDegreesPerSecond')::numeric > (p_constraints->>'maxSpeedDegreesPerSecond')::numeric) then
    raise exception 'Prescription movement speeds are invalid.' using errcode = '22023';
  end if;
  v_rules := p_constraints->'rules';
  if jsonb_typeof(v_rules) is distinct from 'array' then
    raise exception 'Prescription monitoring rules are invalid.' using errcode = '22023';
  end if;
  if jsonb_array_length(v_rules) <> 4
     or (select count(distinct rule->>'key') from jsonb_array_elements(v_rules) as item(rule)) <> 4
     or exists (
       select 1 from jsonb_array_elements(v_rules) as item(rule)
       where rule->>'key' not in ('torso_deviation','elbow_flexion','movement_limit','movement_speed')
          or jsonb_typeof(rule->'enabled') is distinct from 'boolean'
     ) then
    raise exception 'Prescription monitoring rules are invalid.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_rules) as item(rule)
      where rule->>'key' = 'movement_limit' and (rule->>'enabled')::boolean
        and (rule->>'thresholdDegrees' is null or jsonb_typeof(rule->'thresholdDegrees') is distinct from 'number'
          or (rule->>'thresholdDegrees')::numeric < (p_constraints->>'targetMaxDegrees')::numeric
          or (rule->>'thresholdDegrees')::numeric > (p_constraints->>'prescribedMaxDegrees')::numeric)) then
    raise exception 'The additional movement limit must fit within the target and prescribed maximum.' using errcode = '22023';
  end if;

  select pr.exercise_id into v_exercise_id
  from public.prescriptions pr
  join public.patients patient on patient.id = pr.patient_id
  join public.exercises e on e.id = pr.exercise_id
  where pr.id = p_prescription_id and pr.patient_id = p_patient_id
    and pr.approved_by = v_actor and pr.status = 'active'
    and patient.therapist_id = v_actor and e.therapist_id = v_actor
    and e.approved_at is not null and e.exercise_type = 'shoulder_abduction'
    and e.camera_view = 'front';
  if v_exercise_id is null then
    raise exception 'This active prescription is unavailable to your therapist account.' using errcode = '42501';
  end if;

  update public.exercises
  set title = btrim(p_title), instructions = btrim(p_instructions), constraints = p_constraints, updated_at = now()
  where id = v_exercise_id and therapist_id = v_actor;
  if not found then raise exception 'Exercise is unavailable to this therapist.' using errcode = '42501'; end if;
  update public.prescriptions
  set constraints = p_constraints, patient_instructions = btrim(p_patient_instructions)
  where id = p_prescription_id and patient_id = p_patient_id and approved_by = v_actor and status = 'active';
  if not found then raise exception 'Prescription changed before the update completed.' using errcode = '42501'; end if;
  return p_prescription_id;
end;
$$;

create or replace function public.replace_shoulder_abduction_reference(
  p_prescription_id uuid,
  p_patient_id uuid,
  p_reference jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_exercise_id uuid;
  v_side text;
  v_reference_id uuid;
  v_duration integer;
  v_existing_exercise uuid;
  v_existing_frames jsonb;
begin
  if v_actor is null or not exists (select 1 from public.profiles p where p.id = v_actor and p.role = 'therapist') then
    raise exception 'A provisioned therapist account is required.' using errcode = '42501';
  end if;
  select e.id, e.affected_side into v_exercise_id, v_side
  from public.prescriptions pr
  join public.patients patient on patient.id = pr.patient_id
  join public.exercises e on e.id = pr.exercise_id
  where pr.id = p_prescription_id and pr.patient_id = p_patient_id and pr.approved_by = v_actor
    and pr.status = 'active' and patient.therapist_id = v_actor and e.therapist_id = v_actor
    and e.approved_at is not null and e.exercise_type = 'shoulder_abduction' and e.camera_view = 'front';
  if v_exercise_id is null then raise exception 'This active prescription is unavailable to your therapist account.' using errcode = '42501'; end if;
  if jsonb_typeof(p_reference) is distinct from 'object' or p_reference->>'exerciseType' <> 'shoulder_abduction'
     or p_reference->>'affectedSide' <> v_side or p_reference->>'schemaVersion' <> '1.0.0'
     or jsonb_typeof(p_reference->'frames') is distinct from 'array'
     or jsonb_array_length(p_reference->'frames') not between 4 and 260 then
    raise exception 'Reference recording does not match this exercise and side.' using errcode = '22023';
  end if;
  v_reference_id := (p_reference->>'id')::uuid;
  v_duration := (p_reference->>'durationMs')::integer;
  if v_duration not between 350 and 20000 or (p_reference->>'createdAt')::timestamptz is null then
    raise exception 'Reference duration or creation time is invalid.' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_reference_id::text, 0));
  select rm.exercise_id, rm.frames into v_existing_exercise, v_existing_frames
  from public.reference_motions rm where rm.id = v_reference_id;
  if found then
    if v_existing_exercise <> v_exercise_id or v_existing_frames <> p_reference->'frames' then
      raise exception 'This reference identifier is already assigned elsewhere.' using errcode = '23505';
    end if;
  else
    insert into public.reference_motions(id, exercise_id, frames, duration_ms, schema_version, created_at)
    values (v_reference_id, v_exercise_id, p_reference->'frames', v_duration,
      p_reference->>'schemaVersion', (p_reference->>'createdAt')::timestamptz);
  end if;
  update public.prescriptions set reference_motion_id = v_reference_id
  where id = p_prescription_id and patient_id = p_patient_id and approved_by = v_actor and status = 'active';
  if not found then raise exception 'Prescription changed before the reference was replaced.' using errcode = '42501'; end if;
  return v_reference_id;
end;
$$;

create or replace function public.save_patient_session_with_snapshot(
  p_session jsonb,
  p_repetitions jsonb,
  p_prescription_snapshot jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session_id uuid;
begin
  if jsonb_typeof(p_prescription_snapshot) is distinct from 'object'
     or jsonb_typeof(p_prescription_snapshot->'constraints') is distinct from 'object'
     or jsonb_typeof(p_prescription_snapshot->'title') is distinct from 'string'
     or jsonb_typeof(p_prescription_snapshot->'exerciseType') is distinct from 'string' then
    raise exception 'Session prescription snapshot is invalid.' using errcode = '22023';
  end if;
  v_session_id := public.save_patient_session_summary(p_session, p_repetitions);
  update public.sessions set prescription_snapshot = coalesce(prescription_snapshot, p_prescription_snapshot)
  where id = v_session_id and patient_id = (p_session->>'patient_id')::uuid;
  if not found then raise exception 'Session snapshot could not be stored for this patient.' using errcode = '42501'; end if;
  return v_session_id;
end;
$$;

revoke all on function public.update_shoulder_abduction_prescription(uuid,uuid,text,text,text,jsonb) from public, anon;
grant execute on function public.update_shoulder_abduction_prescription(uuid,uuid,text,text,text,jsonb) to authenticated;
revoke all on function public.replace_shoulder_abduction_reference(uuid,uuid,jsonb) from public, anon;
grant execute on function public.replace_shoulder_abduction_reference(uuid,uuid,jsonb) to authenticated;
revoke all on function public.save_patient_session_with_snapshot(jsonb,jsonb,jsonb) from public, anon;
grant execute on function public.save_patient_session_with_snapshot(jsonb,jsonb,jsonb) to authenticated;
