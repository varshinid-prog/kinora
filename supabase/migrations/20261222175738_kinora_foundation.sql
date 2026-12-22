-- Initial private data model. Apply only after reviewing against the active Supabase project.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('therapist', 'patient')),
  display_name text not null,
  created_at timestamptz not null default now()
);
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  therapist_id uuid not null references public.profiles(id),
  profile_id uuid unique references public.profiles(id),
  display_label text not null,
  created_at timestamptz not null default now()
);
create table public.digital_twins (
  patient_id uuid primary key references public.patients(id) on delete cascade,
  proportions jsonb not null,
  schema_version text not null,
  calibrated_at timestamptz not null
);
create table public.exercises (
  id uuid primary key default gen_random_uuid(), therapist_id uuid not null references public.profiles(id),
  title text not null, exercise_type text not null check (exercise_type in ('shoulder_abduction','shoulder_flexion','elbow_flexion')),
  affected_side text not null check (affected_side in ('left','right','bilateral')),
  camera_view text not null check (camera_view in ('front','side')), constraints jsonb not null,
  approved_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.reference_motions (
  id uuid primary key default gen_random_uuid(), exercise_id uuid not null references public.exercises(id) on delete cascade,
  frames jsonb not null, duration_ms integer not null check (duration_ms > 0), schema_version text not null,
  created_at timestamptz not null default now()
);
create table public.prescriptions (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references public.patients(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id), approved_by uuid not null references public.profiles(id),
  constraints jsonb not null, status text not null default 'active' check (status in ('active','paused','completed','cancelled')),
  created_at timestamptz not null default now()
);
create table public.sessions (
  id uuid primary key default gen_random_uuid(), prescription_id uuid not null references public.prescriptions(id),
  patient_id uuid not null references public.patients(id) on delete cascade, started_at timestamptz not null,
  ended_at timestamptz, completed_repetitions integer not null default 0, target_met_repetitions integer not null default 0,
  tracking_quality double precision check (tracking_quality between 0 and 1), stopped_by_patient boolean not null default false,
  reported_discomfort boolean not null default false
);
create table public.repetitions (
  id uuid primary key default gen_random_uuid(), session_id uuid not null references public.sessions(id) on delete cascade,
  ordinal integer not null check (ordinal > 0), peak_angle_degrees double precision not null,
  duration_ms integer not null check (duration_ms >= 0), achieved_target boolean not null,
  within_prescribed_limits boolean not null, compensations jsonb not null default '[]'::jsonb, unique(session_id, ordinal)
);
create table public.concerns (
  id uuid primary key default gen_random_uuid(), patient_id uuid not null references public.patients(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null, original_text text not null check (length(original_text) between 1 and 5000),
  structured_summary jsonb, review_status text not null default 'open' check (review_status in ('open','reviewed')),
  created_at timestamptz not null default now()
);

create index patients_therapist_created_idx on public.patients(therapist_id, created_at);
create index prescriptions_patient_status_idx on public.prescriptions(patient_id, status);
create index sessions_patient_started_idx on public.sessions(patient_id, started_at desc);
create index sessions_prescription_started_idx on public.sessions(prescription_id, started_at desc);
create index repetitions_session_ordinal_idx on public.repetitions(session_id, ordinal);
create index concerns_patient_status_created_idx on public.concerns(patient_id, review_status, created_at desc);

alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.digital_twins enable row level security;
alter table public.exercises enable row level security;
alter table public.reference_motions enable row level security;
alter table public.prescriptions enable row level security;
alter table public.sessions enable row level security;
alter table public.repetitions enable row level security;
alter table public.concerns enable row level security;

-- Profiles are provisioned by a trusted process. Users cannot insert/update their role.
create policy profiles_read_self on public.profiles for select to authenticated using (id = auth.uid());
create policy patients_read_related on public.patients for select to authenticated using (
  profile_id = auth.uid() or therapist_id = auth.uid()
);
create policy patients_therapist_update on public.patients for update to authenticated using (
  therapist_id = auth.uid() and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
) with check (
  therapist_id = auth.uid() and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
);
create policy twins_read_related on public.digital_twins for select to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and (p.profile_id = auth.uid() or p.therapist_id = auth.uid()))
);
create policy twins_therapist_write on public.digital_twins for all to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and p.therapist_id = auth.uid())
  and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
) with check (
  exists (select 1 from public.patients p where p.id = patient_id and p.therapist_id = auth.uid())
  and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
);
create policy twins_patient_insert on public.digital_twins for insert to authenticated with check (
  exists (select 1 from public.patients p where p.id = patient_id and p.profile_id = auth.uid())
);
create policy twins_patient_update on public.digital_twins for update to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and p.profile_id = auth.uid())
) with check (exists (select 1 from public.patients p where p.id = patient_id and p.profile_id = auth.uid()));
create policy exercises_patient_read on public.exercises for select to authenticated using (
  exists (select 1 from public.prescriptions pr join public.patients p on p.id = pr.patient_id where pr.exercise_id = public.exercises.id and p.profile_id = auth.uid())
);
create policy exercises_owner_all on public.exercises for all to authenticated using (
  therapist_id = auth.uid() and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
) with check (
  therapist_id = auth.uid() and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
);
create policy motions_related on public.reference_motions for select to authenticated using (
  exists (select 1 from public.exercises e where e.id = public.reference_motions.exercise_id and (e.therapist_id = auth.uid() or exists (select 1 from public.prescriptions pr join public.patients p on p.id = pr.patient_id where pr.exercise_id = e.id and p.profile_id = auth.uid())))
);
create policy motions_owner_write on public.reference_motions for all to authenticated using (
  exists (select 1 from public.exercises e where e.id = public.reference_motions.exercise_id and e.therapist_id = auth.uid())
) with check (exists (select 1 from public.exercises e where e.id = public.reference_motions.exercise_id and e.therapist_id = auth.uid()));
create policy prescriptions_related_read on public.prescriptions for select to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and (p.profile_id = auth.uid() or p.therapist_id = auth.uid()))
);
create policy prescriptions_therapist_write on public.prescriptions for all to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and p.therapist_id = auth.uid())
  and exists (select 1 from public.exercises e where e.id = public.prescriptions.exercise_id and e.therapist_id = auth.uid() and e.approved_at is not null)
  and approved_by = auth.uid()
  and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
) with check (
  exists (select 1 from public.patients p where p.id = patient_id and p.therapist_id = auth.uid())
  and exists (select 1 from public.exercises e where e.id = public.prescriptions.exercise_id and e.therapist_id = auth.uid() and e.approved_at is not null)
  and approved_by = auth.uid()
  and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
);
create policy sessions_related_read on public.sessions for select to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and (p.profile_id = auth.uid() or p.therapist_id = auth.uid()))
);
create policy sessions_patient_insert on public.sessions for insert to authenticated with check (
  exists (select 1 from public.patients p where p.id = patient_id and p.profile_id = auth.uid())
  and exists (select 1 from public.prescriptions pr where pr.id = prescription_id and pr.patient_id = public.sessions.patient_id)
);
create policy sessions_patient_update on public.sessions for update to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and p.profile_id = auth.uid())
) with check (
  exists (select 1 from public.patients p where p.id = patient_id and p.profile_id = auth.uid())
  and exists (select 1 from public.prescriptions pr where pr.id = prescription_id and pr.patient_id = public.sessions.patient_id)
);
create policy repetitions_related on public.repetitions for select to authenticated using (
  exists (select 1 from public.sessions s join public.patients p on p.id = s.patient_id where s.id = session_id and (p.profile_id = auth.uid() or p.therapist_id = auth.uid()))
);
create policy repetitions_patient_insert on public.repetitions for insert to authenticated with check (
  exists (select 1 from public.sessions s join public.patients p on p.id = s.patient_id where s.id = session_id and p.profile_id = auth.uid())
);
create policy concerns_related_read on public.concerns for select to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and (p.profile_id = auth.uid() or p.therapist_id = auth.uid()))
);
create policy concerns_patient_insert on public.concerns for insert to authenticated with check (
  exists (select 1 from public.patients p where p.id = patient_id and p.profile_id = auth.uid())
  and (session_id is null or exists (select 1 from public.sessions s where s.id = session_id and s.patient_id = public.concerns.patient_id))
);
create policy concerns_therapist_update on public.concerns for update to authenticated using (
  exists (select 1 from public.patients p where p.id = patient_id and p.therapist_id = auth.uid())
  and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
) with check (
  exists (select 1 from public.patients p where p.id = patient_id and p.therapist_id = auth.uid())
  and exists (select 1 from public.profiles r where r.id = auth.uid() and r.role = 'therapist')
);
