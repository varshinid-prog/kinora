# Fictional demo accounts

These four accounts are fictional and are provisioned in the existing Kinora Supabase project. Use them only with synthetic movement data.

| Role | Email | Expected profile |
|---|---|---|
| Therapist | `therapist@kinora.example` | Dr. Meera; linked to Alex |
| Patient | `patient@kinora.example` | Alex; linked to Dr. Meera |
| Therapist | `therapist.other@kinora.invalid` | Other Demo Therapist; linked to Other Demo Patient |
| Patient | `patient.other@kinora.invalid` | Other Demo Patient; linked to Other Demo Therapist |

## Choose primary demo credentials

Run `node scripts/set-kinora-demo-credentials.mjs` from macOS Terminal. It accepts passwords of at least six characters with terminal echo disabled, updates only the two primary fictional Auth users through the Supabase Auth Admin API, confirms both `.example` emails without sending mail, and verifies password sign-in. The trusted admin key is read silently from the existing Keychain item `Kinora Milestone 3 Auth Admin`; demo passwords are never stored by the command. Save each password in your browser password manager during local app sign-in for routine demonstrations. Never paste passwords into chat, docs, source control, or shared terminal output.

The Kinora app has no public signup or role picker. Sign in at `/login`; the application reads the trusted role from the matching `profiles` row and redirects to the correct workspace. A user without a supported role profile is rejected.

## Reprovision after a database reset

Create/confirm each Auth user in Supabase Dashboard → Authentication → Users, then use a trusted administrator tool to restore its existing role profile and patient link. Do not recreate accounts if they already exist. Keep Auth UUIDs in the secured project administration record, not in the app or public documentation. Do not insert into `auth.users` directly.

## Verified status

- The four existing Auth users retain their IDs, expected trusted roles and isolated patient links. The primary profile names are Dr. Meera and Alex.
- Supabase Auth accepted and confirmed `therapist@kinora.example` and `patient@kinora.example`; each email identity matches. The update used the Admin API and sent no email.
- Supabase password sign-in succeeded for both updated primary accounts. No password was returned by the helper or stored in the repository.
- The login form uses `username` and `current-password` autocomplete. The user confirmed browser sign-in and password-manager save/autofill for both accounts in Chrome after setup; the local app also returned the patient workspace after authentication.
- Authenticated JWT ownership checks have exercised both Demo and Other Demo roles. Keep all test rows fictional and remove temporary fixtures after tests.

The Supabase project is on the Free plan. Leaked-password protection is currently unavailable on that plan; see `docs/DEPLOYMENT.md` and the Supabase [password security guide](https://supabase.com/docs/guides/auth/password-security).
