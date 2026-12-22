# Synthetic demo account setup

The Kinora Supabase project currently has no Auth users. The local platform has no service-role key and does not expose an administrative account creation endpoint. Use the existing project dashboard to create synthetic accounts; never place passwords or a service key in the repository.

## Create fictional Auth users

1. In the Supabase dashboard, open project `jlvhwsnhyisbdengnlnj` → **Authentication** → **Users** → **Add user**.
2. Create these four synthetic identities and confirm each account. Use unique, randomly generated temporary passwords and deliver them through a private channel to the intended tester. These `.invalid` addresses cannot receive email.
   - `therapist.demo@kinora.invalid` — therapist
   - `patient.demo@kinora.invalid` — patient assigned to the demo therapist
   - `patient.other@kinora.invalid` — patient assigned to the other therapist
   - `therapist.other@kinora.invalid` — isolation test therapist
3. Copy the four Auth user UUIDs from the dashboard. Do not put credentials in SQL or commit them.
4. Open the SQL Editor for this same project. Replace the four UUID strings below with the dashboard values and run the script. It is idempotent for these profile IDs and synthetic labels.

```sql
insert into public.profiles (id, role, display_name) values
  ('00000000-0000-4000-8000-000000000001', 'therapist', 'Demo Therapist'),
  ('00000000-0000-4000-8000-000000000002', 'patient', 'Demo Patient'),
  ('00000000-0000-4000-8000-000000000003', 'patient', 'Other Demo Patient'),
  ('00000000-0000-4000-8000-000000000004', 'therapist', 'Other Demo Therapist')
on conflict (id) do update set role = excluded.role, display_name = excluded.display_name;

insert into public.patients (therapist_id, profile_id, display_label, affected_side, rehabilitation_notes)
values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'Demo Patient', 'right', 'Synthetic account for platform workflow testing.'),
  ('00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'Other Demo Patient', 'left', 'Synthetic isolation test record.')
on conflict (profile_id) do update set
  therapist_id = excluded.therapist_id,
  display_label = excluded.display_label,
  affected_side = excluded.affected_side,
  rehabilitation_notes = excluded.rehabilitation_notes;
```

The four UUID examples are placeholders, not valid project account IDs. Replace all of them before running. Creating Auth users in the dashboard is required first because `profiles.id` references `auth.users`. Never manually insert into `auth.users`.

## Verify

- Sign into `/login` with each synthetic user.
- Demo Therapist should see only Demo Patient and can create a patient record and shoulder abduction prescription.
- Demo Patient should see only the assignment linked to their own profile. Their exercise view remains read-only until movement engine integration.
- Other Demo Therapist and Other Demo Patient should not see the first pair’s records or prescriptions.
- A therapist cannot link an arbitrary patient profile from the app; account links are administrator managed.

Do not seed demo data into a production patient environment. Delete these synthetic Auth users and their related records after testing through approved dashboard/database administration procedures.
