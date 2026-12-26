# Supabase database proposal

The hosted Kinora project is in Mumbai (`ap-south-1`). Migration history through `20261224192415_platform_concern_responses` is applied and verified, including the three Milestone 3 RLS fixes `20261223063402`, `20261223064143`, and `20261223064257`. UUID PKs, UTC timestamps and RLS are in use. Auth account is `auth.users`; `profiles.id` references it. A trusted server/admin provisioning flow assigns role; users cannot self-promote. Four fictional demo users have profiles and isolated patient links.

```mermaid
erDiagram
  PROFILES ||--o{ PATIENTS : therapist
  PATIENTS ||--o| DIGITAL_TWINS : has
  PROFILES ||--o{ EXERCISES : authors
  EXERCISES ||--o{ REFERENCE_MOTIONS : captures
  PATIENTS ||--o{ PRESCRIPTIONS : receives
  EXERCISES ||--o{ PRESCRIPTIONS : prescribed
  PROFILES ||--o{ PRESCRIPTIONS : approves
  PRESCRIPTIONS ||--o{ SESSIONS : performed
  SESSIONS ||--o{ REPETITIONS : records
  PATIENTS ||--o{ CONCERNS : reports
```

| Table | Main columns and rules |
|---|---|
| profiles | `id uuid PK references auth.users`, `role text check`, `display_name`, `created_at`; role changed only by trusted provisioning |
| patients | `id uuid PK`, `therapist_id uuid FK profiles`, `profile_id uuid unique FK profiles nullable`, `display_label`, nullable `affected_side`, bounded `rehabilitation_notes`, `created_at`; therapist assignment is authority boundary; profile links are administrator managed |
| digital_twins | `patient_id uuid PK/FK`, `proportions jsonb`, `schema_version`, `calibrated_at`; relative ratios, no absolute claim. Existing RLS allows an authenticated patient to insert/update only their own row and allows the assigned therapist to read. Recalibration replaces the current row; there is no audit history. |
| exercises | `id uuid PK`, `therapist_id FK`, `title`, bounded `instructions`, `exercise_type`, `affected_side`, `camera_view`, `constraints jsonb`, `approved_at`, timestamps |
| reference_motions | `id uuid PK`, `exercise_id FK`, `frames jsonb`, `duration_ms`, `schema_version`, created; pose-only bounded payload |
| prescriptions | `id uuid PK`, `patient_id FK`, `exercise_id FK`, `approved_by FK`, `constraints jsonb`, bounded `patient_instructions`, nullable same-exercise `reference_motion_id`, `status`, `created_at` |
| sessions | `id uuid PK`, `prescription_id FK`, `patient_id FK`, timestamps, counts, tracking quality, stopped/discomfort flags, bounded `feedback_events`, idempotency `submission_payload` |
| repetitions | `id uuid PK`, `session_id FK`, `ordinal`, start/end relative milliseconds, peak/duration, target/limit booleans, `compensations jsonb` |
| concerns | `id uuid PK`, `patient_id FK`, nullable same-patient session FK, `original_text`, `review_status`, nullable `therapist_response` (≤2,000 chars), nullable `reviewed_at`, timestamps |

Indexes: patients `(therapist_id, created_at)`, prescriptions `(patient_id, status)`, sessions `(patient_id, started_at desc)` and `(prescription_id, started_at desc)`, repetitions `(session_id, ordinal)`, concerns `(patient_id, review_status, created_at desc)`. JSONB is limited to versioned flexible configurations/pose frames; validate and cap payload sizes before insert. Never persist video.

RLS is enabled on all nine public tables. Patients select their linked row; therapist operations check both row assignment and `profiles.role='therapist'`. Twin, prescriptions, sessions, repetitions and concerns access derives through the patient or assigned therapist. Exercise writes require owner therapist; patient reads only exercises through their prescriptions. Reference motion follows exercise access. There are no broad public policies. Real authenticated JWT tests (not only simulated claims) verified the four fictional accounts and cross-user read/insert/update denial for prescriptions, reference motions, sessions and repetitions. Concern RLS remains the existing patient/assigned-therapist ownership policy; the response migration does not broaden access. See current results in `docs/TESTING.md` and `docs/INTEGRATION_CHECKLIST.md`. The current Supabase security advisor reports leaked-password protection disabled; Supabase documents it as Pro plan and above, while this project organization is Free. Retention/deletion policy must be decided before real patient use; demo accounts/data are fictional and labelled.

Calibration uses the existing `digital_twins` table; no schema migration was needed. The authenticated server action resolves `patient_id` from the current profile, validates the shared profile version and bounded ratios, requires at least 20 samples, checks that the submitted `patientId` matches, then upserts under the patient's existing RLS policy. Real-JWT checks allowed the owner upsert/read and assigned therapist read and denied unrelated patient/therapist reads plus unrelated patient insert/update. The synthetic profile fixture was deleted; the table is empty. The server cannot verify that a client-reported profile came from a camera without uploading raw landmarks, which Kinora does not do. Browser camera-to-save behavior is still pending physical acceptance.

## Platform workflow migration

`20261222194122_milestone2_workflows` adds therapist-authored patient side/notes, exercise instructions, assignment instructions and optional reference-motion linkage. RLS permits therapists to insert only unlinked records they own; an invoker trigger rejects authenticated `profile_id` changes. Therapists can read profile names only for patients already assigned to them. Prescription writes require an owned approved exercise and, when present, a reference motion belonging to that exercise. Auth account creation and patient linking remain trusted administrator tasks. The migration is applied to project `jlvhwsnhyisbdengnlnj`; SQL security advisor returned no findings.

## Movement persistence migrations

`20261223052951_milestone3_movement_persistence` adds session feedback, complete repetition timing and an idempotency payload. Its two `SECURITY INVOKER` RPCs create a therapist-owned approved shoulder-abduction exercise, validated reference motion and prescription atomically, and persist a patient-owned session plus repetitions atomically. `20261223053649_milestone3_session_validation_hardening` checks summary field presence and target-met counts. RPC execution is granted to `authenticated` (and owner/service role); `public`/`anon` execution is revoked. Each operation checks `auth.uid()`, patient/therapist ownership and active approved exercise state, so it retains normal table RLS. A repeated identical motion ID returns its original same-patient assignment; reuse across patients/exercises is rejected. Session retry returns success only when the exact submitted structured result matches the persisted payload. No camera pixels or video are stored.

`20261226182540_assignment_retry_serialization` adds a transaction-scoped advisory lock keyed by reference UUID to the existing `SECURITY INVOKER` assignment RPC. Concurrent retries with the same reference now serialize and return the original assignment after validating owner, patient, exercise side/type and exact frame payload. It does not alter RLS, grants, ownership checks or the atomic exercise/reference/prescription transaction.

## Concern response migration

`20261224192415_platform_concern_responses` adds nullable `therapist_response text` constrained to 2,000 characters and `reviewed_at timestamptz`. Patient concern creation still validates linked patient/session ownership. The app updates concern status/response only through an authenticated therapist account; existing concern RLS decides row access. No policy was disabled or widened. A reviewed concern is not a prescription change or emergency response.

The final `/search` route uses the ordinary SSR publishable-key client and the signed-in user’s cookies to search exercise titles, prescription instructions and concerns; therapists can also search assigned patient labels. Each query remains subject to existing RLS; there is no admin client. Public search matches a fixed list of public pages. No database schema or policy change was needed.
