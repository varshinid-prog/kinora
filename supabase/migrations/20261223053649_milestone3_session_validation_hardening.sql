-- Tighten session summary consistency checks; preserve the invoker/RLS boundary.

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

revoke all on function public.save_patient_session_summary(jsonb,jsonb) from public, anon;
grant execute on function public.save_patient_session_summary(jsonb,jsonb) to authenticated;
