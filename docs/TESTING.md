# Testing and validation

Tests and camera observations establish engineering behavior only; they do not establish clinical effectiveness or safety.

## Current verification

- 2026-12-25 final run: `npm run typecheck`, `npm run lint`, `npm test -- --run` (82 tests across 12 files), `npm run build`, and `git diff --check` all passed. Production-start smoke check returned 200 for `/` and `/login`, 307 to `/login` for unauthenticated `/therapist` and `/patient`, and 404 for both development movement routes.
- Real Supabase Auth password checks succeeded for all four existing fictional demo users; genuine app browser login was confirmed for Demo Therapist and Demo Patient. The authenticated concern flow was exercised end to end: patient submission, assigned therapist response/review, and patient-visible response.
- Real authenticated JWT checks verified the four accounts and cross-user read/insert/update denial on prescriptions, reference motions, sessions and repetitions. Concern insert/review/read ownership checks also passed after the concern migration. Synthetic concern rows used for acceptance were removed.
- Session persistence validates the complete `SessionSummary`, checks the authenticated patient's active prescription and ownership, persists the session/repetition rows atomically through the invoker RPC, and accepts retries only for the same structured payload and session ID. A failed result is recoverable in memory and tab-scoped `sessionStorage`; closing the tab/browser or clearing storage can lose an unsaved result.
- Dashboard reports use actual persisted rows. Progress summaries are grouped by prescription, retain missing measurements as “Not recorded”, label degrees/percentages, and do not claim recovery. Per-repetition confidence is not present in the shared contract/database; session-level tracking-ready percentage is displayed separately.

## Automated layers

- Contract/schema tests cover roles, credentials, movement summaries, reference validation, workflow inputs and progress calculations.
- Movement engine tests cover vector/angle math, confidence, thresholds, compensation rules, phase transitions, interruption and reference capture/playback.
- Platform integration must preserve server ownership checks, RLS isolation, migration application, malformed payload rejection, retry idempotency and camera cleanup.
- Frontend review covered 375/768/1024/1440 px with no horizontal overflow on the patient dashboard, therapist patient list/profile and assignment form. Keyboard navigation reached the main patient list controls. Other viewport and interaction checks remain part of the physical/manual acceptance pass.

## Physical acceptance still needed

Use only the fictional Demo accounts. On a physical webcam, capture and accept a moving-arm reference, verify camera release, assign it to Demo Patient, perform a session and check therapist review. Repeat with the network interrupted at save time, restore it and retry; confirm one session/repetition set. Check camera permission denial/retry and interrupted tracking/reacquisition. These tests need the user's webcam participation; synthetic fixtures are not a substitute.

## Limits

Camera-derived angles and compensation flags are view-dependent estimates and are not clinical ground truth. No clinical validation or production release is claimed.
