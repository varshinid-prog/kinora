# Supabase database proposal

The hosted Kinora project is in Mumbai (`ap-south-1`). Migrations `20261222175738_kinora_foundation` and `20261222194122_milestone2_workflows` are applied and verified. UUID PKs, UTC timestamps and RLS are in use. Auth account is `auth.users`; `profiles.id` references it. A trusted server/admin provisioning flow assigns role; users cannot self-promote. No user accounts are provisioned yet.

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
| digital_twins | `patient_id uuid PK/FK`, `proportions jsonb`, `schema_version`, `calibrated_at`; relative ratios, no absolute claim |
| exercises | `id uuid PK`, `therapist_id FK`, `title`, bounded `instructions`, `exercise_type`, `affected_side`, `camera_view`, `constraints jsonb`, `approved_at`, timestamps |
| reference_motions | `id uuid PK`, `exercise_id FK`, `frames jsonb`, `duration_ms`, `schema_version`, created; pose-only bounded payload |
| prescriptions | `id uuid PK`, `patient_id FK`, `exercise_id FK`, `approved_by FK`, `constraints jsonb`, bounded `patient_instructions`, nullable same-exercise `reference_motion_id`, `status`, `created_at` |
| sessions | `id uuid PK`, `prescription_id FK`, `patient_id FK`, timestamps, counts, tracking quality, stopped/discomfort flags |
| repetitions | `id uuid PK`, `session_id FK`, `ordinal`, peak/duration, target/limit booleans, `compensations jsonb` |
| concerns | `id uuid PK`, `patient_id FK`, nullable session FK, `original_text`, optional structured summary JSONB, status and timestamps |

Indexes: patients `(therapist_id, created_at)`, prescriptions `(patient_id, status)`, sessions `(patient_id, started_at desc)` and `(prescription_id, started_at desc)`, repetitions `(session_id, ordinal)`, concerns `(patient_id, review_status, created_at desc)`. JSONB is limited to versioned flexible configurations/pose frames; validate and cap payload sizes before insert. Never persist video.

RLS is enabled on all nine tables. Patients select own row via linked profile; therapist operations check both row assignment and `profiles.role='therapist'`. Twin, prescriptions, sessions, repetitions and concerns access derives through the patient or assigned therapist. Exercise writes require owner therapist; patient reads only exercises through their prescriptions. Reference motion follows exercise access. There are no broad public policies. Remote catalog checks verified all tables, keys, policy counts and RLS enabled. Cross-user behavior has not yet been exercised with provisioned test accounts. Retention/deletion policy must be decided before real patient use; demo accounts/data are fictional and labelled. Local migration version matches the remote migration history.

## Platform workflow migration

`20261222194122_milestone2_workflows` adds therapist-authored patient side/notes, exercise instructions, assignment instructions and optional reference-motion linkage. RLS permits therapists to insert only unlinked records they own; an invoker trigger rejects authenticated `profile_id` changes. Therapists can read profile names only for patients already assigned to them. Prescription writes require an owned approved exercise and, when present, a reference motion belonging to that exercise. Auth account creation and patient linking remain trusted administrator tasks. The migration is applied to project `jlvhwsnhyisbdengnlnj`; SQL security advisor returned no findings.
