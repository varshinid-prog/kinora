-- Platform workflows: therapist-managed patient records and prescription details.
-- Auth profiles remain administrator-provisioned; app users cannot link or elevate profiles.

alter table public.patients
  add column affected_side text check (affected_side in ('left', 'right', 'bilateral')),
  add column rehabilitation_notes text not null default '' check (char_length(rehabilitation_notes) <= 2000);

alter table public.exercises
  add column instructions text not null default '' check (char_length(instructions) <= 3000);

alter table public.prescriptions
  add column patient_instructions text not null default '' check (char_length(patient_instructions) <= 3000),
  add column reference_motion_id uuid references public.reference_motions(id) on delete set null;

comment on column public.patients.affected_side is 'Clinician-entered side for the current rehabilitation focus; null means not recorded.';
comment on column public.patients.rehabilitation_notes is 'Short therapist-authored rehabilitation context, not a diagnosis or medical record.';
comment on column public.exercises.instructions is 'Therapist-authored exercise instructions for this supported exercise.';
comment on column public.prescriptions.patient_instructions is 'Instructions specific to this patient assignment.';
comment on column public.prescriptions.reference_motion_id is 'Optional pose-only therapist reference for the same exercise.';

-- Therapists may create records before a patient login is linked. A trusted admin
-- links profiles after Auth account provisioning; clients cannot choose profile_id.
create policy patients_therapist_insert_unlinked on public.patients
for insert to authenticated
with check (
  therapist_id = (select auth.uid())
  and profile_id is null
  and exists (
    select 1 from public.profiles r
    where r.id = (select auth.uid()) and r.role = 'therapist'
  )
);

-- Assigned therapists can see only the profile row already linked to their own
-- patient record. This exposes no directory of unassigned patient accounts.
create policy profiles_therapist_read_linked_patient on public.profiles
for select to authenticated
using (
  role = 'patient'
  and exists (
    select 1 from public.patients p
    where p.profile_id = profiles.id and p.therapist_id = (select auth.uid())
  )
);

create function public.prevent_patient_profile_link_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and new.profile_id is distinct from old.profile_id then
    raise exception 'Patient account links are administrator-managed.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger patients_profile_link_admin_only
before update of profile_id on public.patients
for each row execute function public.prevent_patient_profile_link_change();

drop policy prescriptions_therapist_write on public.prescriptions;
create policy prescriptions_therapist_write on public.prescriptions
for all to authenticated
using (
  exists (
    select 1 from public.patients p
    where p.id = prescriptions.patient_id and p.therapist_id = (select auth.uid())
  )
  and exists (
    select 1 from public.exercises e
    where e.id = prescriptions.exercise_id
      and e.therapist_id = (select auth.uid())
      and e.approved_at is not null
  )
  and approved_by = (select auth.uid())
  and exists (
    select 1 from public.profiles r
    where r.id = (select auth.uid()) and r.role = 'therapist'
  )
  and (
    reference_motion_id is null
    or exists (
      select 1 from public.reference_motions rm
      where rm.id = prescriptions.reference_motion_id
        and rm.exercise_id = prescriptions.exercise_id
    )
  )
)
with check (
  exists (
    select 1 from public.patients p
    where p.id = prescriptions.patient_id and p.therapist_id = (select auth.uid())
  )
  and exists (
    select 1 from public.exercises e
    where e.id = prescriptions.exercise_id
      and e.therapist_id = (select auth.uid())
      and e.approved_at is not null
  )
  and approved_by = (select auth.uid())
  and exists (
    select 1 from public.profiles r
    where r.id = (select auth.uid()) and r.role = 'therapist'
  )
  and (
    reference_motion_id is null
    or exists (
      select 1 from public.reference_motions rm
      where rm.id = prescriptions.reference_motion_id
        and rm.exercise_id = prescriptions.exercise_id
    )
  )
);
