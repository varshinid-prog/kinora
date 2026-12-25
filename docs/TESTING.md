# Testing and validation

Tests and camera observations establish engineering behavior only; they do not establish clinical effectiveness or safety.

## Current verification

- 2026-12-25 final clean-install run: `npm ci --cache /private/tmp/kinora-npm-cache`, `npm run lint`, `npm run typecheck`, `npm test -- --run` (90 tests across 14 files), `npm run build`, and `git diff --check` passed. Local production smoke check returned 200 for `/` and `/login`, 307 to `/login` for unauthenticated `/therapist` and `/patient`, and 404 for both development movement routes. The server was stopped after the check.
- Supabase project `jlvhwsnhyisbdengnlnj` was re-inspected: the existing `digital_twins` table has the expected patient-keyed JSON proportions/version/timestamp columns and RLS enabled. No M4 migration was added. All public application tables returned by the schema inspection have RLS enabled. The database currently has four profiles and two patient links; there are no saved digital twin profiles, exercises, prescriptions, references or sessions.
- Authenticated JWT checks from the platform completion work verified the four fictional accounts and cross-user read/insert/update denial on prescriptions, reference motions, sessions and repetitions. The end-to-end concern workflow also passed. These prior checks do not constitute a browser test of the new calibration and twin UI.
- New automated tests cover calibration sample count, elapsed time, confidence, incomplete landmarks, unstable estimates, proportion scaling, segment lengths, anatomical side, reference rejection, phase matching and prescription capping. There is no persisted calibration fixture in the project.
- Session persistence validates the complete `SessionSummary`, checks the authenticated patient's active prescription and ownership, persists session/repetition rows atomically through the invoker RPC, and accepts retries only for the same structured payload and session ID. A failed result is recoverable in memory and tab-scoped `sessionStorage`; closing the tab/browser or clearing storage can lose an unsaved result.
- Dashboard reports use actual persisted rows. Progress summaries are grouped by prescription, retain missing measurements as “Not recorded”, label degrees/percentages, and do not claim recovery. Per-repetition confidence is not present in the shared contract/database; session-level tracking-ready percentage is displayed separately.

## Automated layers

- Contract/schema tests cover roles, credentials, movement summaries, reference validation, workflow inputs, calibration profiles and progress calculations.
- Movement engine tests cover vector/angle math, confidence, thresholds, compensation rules, phase transitions, interruption, reference capture/playback, calibration and retargeting.
- Platform integration must preserve server ownership checks, RLS isolation, migration application, malformed payload rejection, retry idempotency and camera cleanup.
- Earlier responsive review covered 375/768/1024/1440 px on platform pages. The new calibration camera and Three.js viewer still need authenticated viewport review. Automated unit tests do not verify WebGL rendering, real camera permission, or physical movement.

## Consolidated physical acceptance checklist

Use only the fictional Demo Therapist and Demo Patient accounts and synthetic movement data. Do not use real patient data.

1. As Demo Patient, deny camera access once and confirm a readable error and retry; then grant access and confirm the camera/model loads, framing guidance is visible, and the stream stops after stop, completion, navigation, or error.
2. Calibrate in a front view with shoulders, hips, elbows and wrists visible and both arms relaxed. Confirm the sample counter advances only on reliable frames, the profile is rejected when landmarks are hidden or the pose shifts, and retake starts a fresh calibration.
3. Save calibration, reload the patient workspace, and confirm the saved relative profile is shown only for that patient. Verify no raw frame/video is uploaded or stored. Inspect the simplified model at front, quarter and side angles; compare both anatomical sides and confirm its movement and segment proportions respond to the profile.
4. As Demo Therapist, capture a moving left or right reference with a complete neutral–raise–return cycle. Confirm interrupted or reversed attempts are rejected, camera tracks stop, and the accepted reference retains side and timing.
5. Assign that reference with a prescription to Demo Patient. Confirm preview motion retains anatomical side and timing and is capped at the patient prescription, even when the therapist demonstration exceeds it.
6. As Demo Patient, review the instruction and limits, start the live exercise, and confirm the solid tracked skeleton and dotted target remain correctly aligned in the mirrored camera view. Confirm target comparison disappears during low-confidence tracking while the independent prescribed movement limit remains active.
7. Complete and save a session, then review the persisted result as Demo Therapist. During a separate synthetic session, interrupt network access during save, confirm a recoverable unsaved state, restore the network, retry the identical payload, and confirm exactly one session with one repetition set.
8. Check interruption/reacquisition, pause/resume, stop, discomfort reporting, and camera indicator cleanup. Repeat the exercise at narrow and wide device viewports and verify controls remain keyboard reachable and readable.

These steps require a physical camera and user participation; no virtual or prerecorded feed can satisfy them. They remain engineering acceptance only.

## Limits

Camera-derived angles and compensation flags are view-dependent estimates and are not clinical ground truth. The 3D model is procedural, based on relative monocular proportions, and is not an anatomical reconstruction. No clinical validation or production release is claimed.
