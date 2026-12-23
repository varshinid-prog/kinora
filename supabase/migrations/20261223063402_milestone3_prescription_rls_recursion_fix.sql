-- Keep therapist writes separate from prescription reads. An ALL policy also
-- participates in SELECT, creating an exercises <-> prescriptions policy cycle.
drop policy if exists prescriptions_therapist_write on public.prescriptions;

create policy prescriptions_therapist_insert on public.prescriptions
for insert to authenticated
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

create policy prescriptions_therapist_update on public.prescriptions
for update to authenticated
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

create policy prescriptions_therapist_delete on public.prescriptions
for delete to authenticated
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
);
