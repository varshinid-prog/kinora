-- Serialize retries that carry the same reference ID. The existing transaction already
-- writes the exercise, reference and prescription atomically; this lock makes the
-- read-before-insert idempotency check safe when a client retries before the first
-- request's response has arrived.
create or replace function public.create_shoulder_abduction_assignment(
  p_patient_id uuid,
  p_title text,
  p_instructions text,
  p_patient_instructions text,
  p_affected_side text,
  p_constraints jsonb,
  p_reference jsonb
) returns table (exercise_id uuid, prescription_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_exercise_id uuid := gen_random_uuid();
  v_prescription_id uuid := gen_random_uuid();
  v_reference_id uuid;
  v_existing_exercise uuid;
  v_existing_prescription uuid;
  v_existing_owner uuid;
  v_existing_patient uuid;
  v_existing_side text;
  v_existing_type text;
  v_existing_frames jsonb;
  v_existing_duration integer;
  v_existing_schema text;
  v_frame jsonb;
  v_previous_time integer := -1;
  v_time integer;
  v_duration integer;
begin
  if v_actor is null or not exists (
    select 1 from public.profiles p where p.id = v_actor and p.role = 'therapist'
  ) then raise exception 'A provisioned therapist account is required.' using errcode = '42501'; end if;
  if not exists (select 1 from public.patients p where p.id = p_patient_id and p.therapist_id = v_actor) then
    raise exception 'Patient is not assigned to this therapist.' using errcode = '42501';
  end if;
  if p_title is null or p_instructions is null or p_patient_instructions is null
     or length(btrim(p_title)) not between 3 and 120 or length(btrim(p_instructions)) not between 8 and 3000
     or length(p_patient_instructions) > 3000 or p_affected_side not in ('left','right','bilateral')
     or jsonb_typeof(p_constraints) is distinct from 'object' then
    raise exception 'Exercise details are invalid.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_reference) is distinct from 'object' or p_reference->>'exerciseType' <> 'shoulder_abduction'
     or p_reference->>'affectedSide' <> p_affected_side or p_reference->>'schemaVersion' <> '1.0.0'
     or jsonb_typeof(p_reference->'frames') is distinct from 'array' then
    raise exception 'Reference motion does not match the supported exercise and side.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_reference->'frames') not between 4 and 260 then
    raise exception 'Reference frame count is invalid.' using errcode = '22023';
  end if;
  v_reference_id := (p_reference->>'id')::uuid;
  v_duration := (p_reference->>'durationMs')::integer;
  if v_duration not between 350 and 20000 or (p_reference->>'createdAt')::timestamptz is null then
    raise exception 'Reference motion duration or creation time is invalid.' using errcode = '22023';
  end if;
  for v_frame in select value from jsonb_array_elements(p_reference->'frames') loop
    if jsonb_typeof(v_frame) <> 'object' or jsonb_typeof(v_frame->'landmarks') <> 'array'
       or jsonb_array_length(v_frame->'landmarks') not between 1 and 12 then
      raise exception 'Reference motion frame is invalid.' using errcode = '22023';
    end if;
    v_time := (v_frame->>'timestampMs')::integer;
    if v_time <= v_previous_time or (v_previous_time = -1 and v_time <> 0)
       or (v_previous_time >= 0 and v_time - v_previous_time > 350)
       or (v_frame->>'confidence')::double precision not between 0 and 1 then
      raise exception 'Reference timestamps or confidence are invalid.' using errcode = '22023';
    end if;
    v_previous_time := v_time;
  end loop;
  if v_previous_time <> v_duration then raise exception 'Reference duration does not match its final frame.' using errcode = '22023'; end if;

  -- The lock is transaction-scoped and keyed by the stable reference UUID. Concurrent
  -- identical retries wait here, then return the assignment created by the first call.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_reference_id::text, 0));

  select rm.exercise_id, e.therapist_id, e.affected_side, e.exercise_type, rm.frames, rm.duration_ms,
         rm.schema_version, pr.id, pr.patient_id
    into v_existing_exercise, v_existing_owner, v_existing_side, v_existing_type, v_existing_frames,
         v_existing_duration, v_existing_schema, v_existing_prescription, v_existing_patient
    from public.reference_motions rm
    join public.exercises e on e.id = rm.exercise_id
    left join public.prescriptions pr on pr.reference_motion_id = rm.id
   where rm.id = v_reference_id;
  if found then
    if v_existing_owner <> v_actor or v_existing_side <> p_affected_side or v_existing_type <> 'shoulder_abduction'
       or v_existing_frames <> p_reference->'frames' or v_existing_duration <> v_duration
       or v_existing_schema <> p_reference->>'schemaVersion' or v_existing_prescription is null then
      raise exception 'Reference motion id is already used by a different assignment.' using errcode = '23505';
    end if;
    if v_existing_patient <> p_patient_id or not exists (select 1 from public.prescriptions pr where pr.id = v_existing_prescription and pr.patient_id = p_patient_id) then
      raise exception 'Reference motion is already assigned to another patient.' using errcode = '23505';
    end if;
    return query select v_existing_exercise, v_existing_prescription;
    return;
  end if;

  insert into public.exercises (id, therapist_id, title, instructions, exercise_type, affected_side, camera_view, constraints, approved_at)
  values (v_exercise_id, v_actor, btrim(p_title), btrim(p_instructions), 'shoulder_abduction', p_affected_side, 'front', p_constraints, now());
  insert into public.reference_motions (id, exercise_id, frames, duration_ms, schema_version, created_at)
  values (v_reference_id, v_exercise_id, p_reference->'frames', v_duration, p_reference->>'schemaVersion', (p_reference->>'createdAt')::timestamptz);
  insert into public.prescriptions (id, patient_id, exercise_id, approved_by, constraints, patient_instructions, reference_motion_id, status)
  values (v_prescription_id, p_patient_id, v_exercise_id, v_actor, p_constraints, btrim(p_patient_instructions), v_reference_id, 'active');
  return query select v_exercise_id, v_prescription_id;
end;
$$;
