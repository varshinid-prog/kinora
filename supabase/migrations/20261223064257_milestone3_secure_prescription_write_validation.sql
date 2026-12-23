-- Keep cross-table prescription ownership checks out of the exposed policy
-- recursion graph. The private helper returns only a boolean and binds every
-- check to the caller's trusted auth.uid() and therapist profile.
create or replace function private.therapist_can_manage_prescription(
  p_patient_id uuid,
  p_exercise_id uuid,
  p_approved_by uuid,
  p_reference_motion_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_approved_by = (select auth.uid())
    and exists (
      select 1 from public.profiles r
      where r.id = (select auth.uid()) and r.role = 'therapist'
    )
    and exists (
      select 1 from public.patients p
      where p.id = p_patient_id and p.therapist_id = (select auth.uid())
    )
    and exists (
      select 1 from public.exercises e
      where e.id = p_exercise_id and e.therapist_id = (select auth.uid()) and e.approved_at is not null
    )
    and (
      p_reference_motion_id is null
      or exists (
        select 1 from public.reference_motions rm
        where rm.id = p_reference_motion_id and rm.exercise_id = p_exercise_id
      )
    );
$$;

revoke all on function private.therapist_can_manage_prescription(uuid,uuid,uuid,uuid) from public, anon;
grant execute on function private.therapist_can_manage_prescription(uuid,uuid,uuid,uuid) to authenticated;

drop policy if exists prescriptions_therapist_insert on public.prescriptions;
create policy prescriptions_therapist_insert on public.prescriptions
for insert to authenticated
with check (private.therapist_can_manage_prescription(patient_id, exercise_id, approved_by, reference_motion_id));

drop policy if exists prescriptions_therapist_update on public.prescriptions;
create policy prescriptions_therapist_update on public.prescriptions
for update to authenticated
using (private.therapist_can_manage_prescription(patient_id, exercise_id, approved_by, reference_motion_id))
with check (private.therapist_can_manage_prescription(patient_id, exercise_id, approved_by, reference_motion_id));

drop policy if exists prescriptions_therapist_delete on public.prescriptions;
create policy prescriptions_therapist_delete on public.prescriptions
for delete to authenticated
using (private.therapist_can_manage_prescription(patient_id, exercise_id, approved_by, reference_motion_id));
