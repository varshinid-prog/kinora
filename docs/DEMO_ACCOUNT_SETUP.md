# Synthetic demo account setup

This project uses synthetic identities only. The current Codex Supabase connector has database access but no Auth user creation tool, and the local project has no service-role credential. Do not add an administrative endpoint or place service credentials in the repository.

## Current provisioning

The four fictional Auth users below were created in the Supabase Dashboard on 2026-12-23. Their role profiles and two isolated patient links are provisioned. UUIDs are kept in Supabase and intentionally not repeated in this document. No passwords are stored in the repository.

## Recreate after a reset

In Supabase project `jlvhwsnhyisbdengnlnj` → **Authentication** → **Users** → **Add user**, create and confirm these four fictional accounts with unique temporary passwords:

- `therapist.demo@kinora.invalid` — Demo Therapist
- `patient.demo@kinora.invalid` — Demo Patient
- `therapist.other@kinora.invalid` — Other Demo Therapist
- `patient.other@kinora.invalid` — Other Demo Patient

Copy and share only the four Auth UUIDs with the Kinora developer. Do not share passwords. The `.invalid` domain is fictional and cannot receive email.

Once the UUIDs are available, a trusted Supabase SQL tool can create profiles with roles and link each patient to its own therapist. No app user can self-assign a role or patient link. Never insert directly into `auth.users`.

## Verification status

- Simulated authenticated SQL claims confirmed that each demo patient and therapist sees only its own linked patient row. This is not a browser JWT sign-in test.
- Sign in with the therapist and patient accounts and confirm the correct role redirects. This remains pending; passwords were not shared.
- Demo Therapist should see and assign only Demo Patient; the other therapist should be isolated. The current synthetic patient-row isolation was checked, but assignment workflows remain pending signed-in browser testing.
- Demo Patient should see only their own active assignment and saved session observations. This remains pending a saved synthetic assignment/session.
- Attempts by another patient or therapist to read, mutate or save against an assignment should be denied by RLS and transactional ownership checks; full workflow checks remain pending.
- The patient can report discomfort, stop, and retry persistence without rerunning the exercise.

No real patient data is permitted in these demo accounts. Delete synthetic Auth users and related records after testing through approved administrative procedures.
