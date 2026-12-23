-- Milestone 3: persist therapist-approved pose references and patient summaries.
-- Functions run as the caller and therefore remain subject to table grants and RLS.

alter table public.sessions
  add column feedback_events jsonb not null default '[]'::jsonb
    check (jsonb_typeof(feedback_events) = 'array'),
  add column submission_payload jsonb not null default '{}'::jsonb;

alter table public.repetitions
  add column started_at_ms integer not null default 0 check (started_at_ms >= 0),
  add column completed_at_ms integer not null default 0 check (completed_at_ms >= started_at_ms);

update public.repetitions set completed_at_ms = duration_ms;

create unique index prescriptions_reference_motion_unique_idx
  on public.prescriptions(reference_motion_id) where reference_motion_id is not null;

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

  -- Retry of an accepted reference returns its original assignment. Reusing it for another
  -- patient or exercise is rejected so the recording cannot drift across assignments.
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

create or replace function public.save_patient_session_summary(
  p_session jsonb,
  p_repetitions jsonb
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_patient_id uuid;
  v_prescription_id uuid;
  v_session_id uuid;
  v_existing_payload jsonb;
  v_rep jsonb;
  v_ordinal integer;
  v_count integer := 0;
  v_target integer := 0;
begin
  if v_actor is null or p_session is null or jsonb_typeof(p_session) is distinct from 'object'
     or p_repetitions is null or jsonb_typeof(p_repetitions) is distinct from 'array' then
    raise exception 'Session payload is invalid or exceeds the storage limit.' using errcode = '22023';
  end if;
  if octet_length(p_session::text) > 1000000 or octet_length(p_repetitions::text) > 1000000 then
    raise exception 'Session payload exceeds the storage limit.' using errcode = '22023';
  end if;
  v_patient_id := (p_session->>'patient_id')::uuid;
  v_prescription_id := (p_session->>'prescription_id')::uuid;
  v_session_id := (p_session->>'id')::uuid;
  if not (p_session ?& array['id','prescription_id','patient_id','started_at','ended_at','completed_repetitions','target_met_repetitions','tracking_quality','stopped_by_patient','reported_discomfort','feedback_events']) then
    raise exception 'Session fields are incomplete.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.patients p where p.id = v_patient_id and p.profile_id = v_actor) then
    raise exception 'Patient does not own this session.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.prescriptions pr join public.exercises e on e.id = pr.exercise_id
     where pr.id = v_prescription_id and pr.patient_id = v_patient_id and pr.status = 'active'
       and e.approved_at is not null and e.exercise_type = 'shoulder_abduction' and e.camera_view = 'front'
  ) then raise exception 'Prescription is not active and supported for this patient.' using errcode = '42501'; end if;
  if (p_session->>'ended_at')::timestamptz < (p_session->>'started_at')::timestamptz
     or (p_session->>'completed_repetitions')::integer < 0
     or (p_session->>'target_met_repetitions')::integer < 0
     or (p_session->>'target_met_repetitions')::integer > (p_session->>'completed_repetitions')::integer
     or (p_session->>'tracking_quality')::double precision not between 0 and 1
     or jsonb_typeof(p_session->'feedback_events') is distinct from 'array'
     or jsonb_array_length(p_repetitions) <> (p_session->>'completed_repetitions')::integer then
    raise exception 'Session counts, timestamps or feedback are invalid.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_session->'feedback_events') > 2000 then
    raise exception 'Session feedback is too large.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_session->'feedback_events') f(value)
      where jsonb_typeof(value) is distinct from 'object'
         or not (value ?& array['kind','priority','message','timestampMs'])
         or coalesce(value->>'kind' not in ('guidance','tracking','limit','discomfort'), true)
         or coalesce(value->>'priority' not in ('low','normal','high'), true)
         or coalesce(length(value->>'message') not between 1 and 500, true)
         or (value->>'timestampMs')::double precision not between 0 and 14400000) then
    raise exception 'Session feedback contains invalid events.' using errcode = '22023';
  end if;
  for v_rep in select value from jsonb_array_elements(p_repetitions) loop
    v_ordinal := (v_rep->>'ordinal')::integer;
    if jsonb_typeof(v_rep) is distinct from 'object'
       or not (v_rep ?& array['ordinal','peak_angle_degrees','duration_ms','started_at_ms','completed_at_ms','achieved_target','within_prescribed_limits','compensations'])
       or v_ordinal <> v_count + 1 or (v_rep->>'peak_angle_degrees')::double precision not between 0 and 180
       or (v_rep->>'started_at_ms')::integer < 0 or (v_rep->>'completed_at_ms')::integer < (v_rep->>'started_at_ms')::integer
       or (v_rep->>'duration_ms')::integer <> (v_rep->>'completed_at_ms')::integer - (v_rep->>'started_at_ms')::integer
       or jsonb_typeof(v_rep->'achieved_target') is distinct from 'boolean' or jsonb_typeof(v_rep->'within_prescribed_limits') is distinct from 'boolean'
       or jsonb_typeof(v_rep->'compensations') is distinct from 'array' or jsonb_array_length(v_rep->'compensations') > 4 then
      raise exception 'Session repetition payload is invalid.' using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(v_rep->'compensations') c(value)
      where jsonb_typeof(value) is distinct from 'object'
         or not (value ?& array['rule','message','timestampMs'])
         or coalesce(value->>'rule' not in ('torso_deviation','elbow_flexion','movement_limit','movement_speed'), true)
         or coalesce(length(value->>'message') not between 1 and 500, true)
         or (value->>'timestampMs')::double precision not between 0 and 14400000
         or (value ? 'observedDegrees' and (value->>'observedDegrees')::double precision not between 0 and 180)
         or (value ? 'thresholdDegrees' and (value->>'thresholdDegrees')::double precision not between 0 and 180)) then
      raise exception 'Session compensation event is invalid.' using errcode = '22023';
    end if;
    v_count := v_count + 1;
  end loop;
  select count(*) into v_target from jsonb_array_elements(p_repetitions)
   where (value->>'achieved_target')::boolean;
  if v_target <> (p_session->>'target_met_repetitions')::integer then
    raise exception 'Target met count does not match completed repetitions.' using errcode = '22023';
  end if;

  select submission_payload into v_existing_payload from public.sessions where id = v_session_id;
  if found then
    if v_existing_payload = jsonb_build_object('session', p_session, 'repetitions', p_repetitions) then return v_session_id; end if;
    raise exception 'Session id was already used with different results.' using errcode = '23505';
  end if;

  insert into public.sessions (id, prescription_id, patient_id, started_at, ended_at, completed_repetitions,
    target_met_repetitions, tracking_quality, stopped_by_patient, reported_discomfort, feedback_events, submission_payload)
  values (v_session_id, v_prescription_id, v_patient_id, (p_session->>'started_at')::timestamptz,
    (p_session->>'ended_at')::timestamptz, (p_session->>'completed_repetitions')::integer,
    (p_session->>'target_met_repetitions')::integer, (p_session->>'tracking_quality')::double precision,
    (p_session->>'stopped_by_patient')::boolean, (p_session->>'reported_discomfort')::boolean,
    p_session->'feedback_events', jsonb_build_object('session', p_session, 'repetitions', p_repetitions));

  insert into public.repetitions (session_id, ordinal, peak_angle_degrees, duration_ms, achieved_target,
    within_prescribed_limits, compensations, started_at_ms, completed_at_ms)
  select v_session_id, (value->>'ordinal')::integer, (value->>'peak_angle_degrees')::double precision,
    (value->>'duration_ms')::integer, (value->>'achieved_target')::boolean,
    (value->>'within_prescribed_limits')::boolean, value->'compensations',
    (value->>'started_at_ms')::integer, (value->>'completed_at_ms')::integer
  from jsonb_array_elements(p_repetitions);
  return v_session_id;
end;
$$;

revoke all on function public.create_shoulder_abduction_assignment(uuid,text,text,text,text,jsonb,jsonb) from public, anon;
grant execute on function public.create_shoulder_abduction_assignment(uuid,text,text,text,text,jsonb,jsonb) to authenticated;
revoke all on function public.save_patient_session_summary(jsonb,jsonb) from public, anon;
grant execute on function public.save_patient_session_summary(jsonb,jsonb) to authenticated;
