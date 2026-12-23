-- Exercise visibility for patients is derived from their prescriptions. Keep the
-- relationship lookup behind a private boolean helper so therapist prescription
-- write checks can safely read exercises without nesting exposed RLS policies.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.patient_has_prescribed_exercise(p_exercise_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.prescriptions pr
    join public.patients p on p.id = pr.patient_id
    where pr.exercise_id = p_exercise_id
      and p.profile_id = (select auth.uid())
      and pr.status = 'active'
  );
$$;

revoke all on function private.patient_has_prescribed_exercise(uuid) from public, anon;
grant execute on function private.patient_has_prescribed_exercise(uuid) to authenticated;

drop policy if exists exercises_patient_read on public.exercises;
create policy exercises_patient_read on public.exercises
for select to authenticated
using (private.patient_has_prescribed_exercise(id));
