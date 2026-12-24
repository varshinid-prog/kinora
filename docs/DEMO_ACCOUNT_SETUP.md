# Fictional demo accounts

These four accounts are fictional and are provisioned in the existing Kinora Supabase project. Use them only with synthetic movement data.

| Role | Email | Expected profile |
|---|---|---|
| Therapist | `therapist.demo@kinora.invalid` | Demo Therapist; linked to Demo Patient |
| Patient | `patient.demo@kinora.invalid` | Demo Patient; linked to Demo Therapist |
| Therapist | `therapist.other@kinora.invalid` | Other Demo Therapist; linked to Other Demo Patient |
| Patient | `patient.other@kinora.invalid` | Other Demo Patient; linked to Other Demo Therapist |

## Retrieve credentials

Passwords are stored only in macOS Keychain. Open **Keychain Access**, search the exact email address, and open the generic password item whose account is `Kinora Demo Credentials`. Use **Show password** after macOS authorizes access. Never paste passwords into chat, source files, documentation or a shared terminal. If an item is missing or no longer works, ask the Kinora project administrator to reset that fictional Auth user and store its new password directly in Keychain.

The Kinora app has no public signup or role picker. Sign in at `/login`; the application reads the trusted role from the matching `profiles` row and redirects to the correct workspace. A user without a supported role profile is rejected.

## Reprovision after a database reset

Create/confirm each Auth user in Supabase Dashboard → Authentication → Users, then use a trusted administrator tool to restore its existing role profile and patient link. Do not recreate accounts if they already exist. Keep Auth UUIDs in the secured project administration record, not in the app or public documentation. Do not insert into `auth.users` directly.

## Verified status

- All four existing Auth users have confirmed emails, expected trusted roles and expected isolated patient links.
- Current Keychain passwords were verified with Supabase password sign-in; no reset was needed.
- Genuine local browser sign-in was verified this sprint for Demo Therapist and Demo Patient. The synthetic concern submission, therapist response and patient-visible response were also verified in the app.
- Authenticated JWT ownership checks have exercised both Demo and Other Demo roles. Keep all test rows fictional and remove temporary fixtures after tests.

The Supabase project is on the Free plan. Leaked-password protection is currently unavailable on that plan; see `docs/DEPLOYMENT.md` and the Supabase [password security guide](https://supabase.com/docs/guides/auth/password-security).
