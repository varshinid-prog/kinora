# Testing and validation

Tests and camera observations establish engineering behavior only; they do not establish clinical effectiveness or safety.

## Current verification

- Final public-site follow-up (2026-12-26): `npm ci --cache /private/tmp/kinora-npm-cache` completed with zero reported vulnerabilities; lint and typecheck passed; 95 tests across 15 files passed; production build passed; `git diff --check` was rerun after cleanup. Five new checks cover theme fallback, consent parsing, public-only analytics gating, UTM allowlisting, search bounds and LIKE wildcard escaping.
- Local production smoke passed: `/`, `/login`, `/privacy`, `/terms`, `/faq`, `/search`, `/robots.txt`, `/sitemap.xml`, favicon, social PNG and manifest returned 200; unknown path and production movement harness returned 404; unauthenticated patient and therapist roots redirected to login (307). Sitemap listed only public informational pages; private robots/noindex rules and the CSP were present.
- Browser inspection of the rebuilt local app confirmed the public home, public search result for “camera” (no query in URL), FAQ disclosure, light/system theme control, sign-in password visibility, mobile navigation at the available ~350px viewport (including Escape closing and returning focus), privacy section copy controls, cookie preference reopening and optional-cookie rejection. Other requested viewport widths and authenticated search remain unverified.
- Public HTTPS edge check (2026-12-26): the previously reported Vercel origin returned HTTPS 200 and HTTP 308 to HTTPS. This does not verify the currently deployed application source or Vercel project settings.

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

Start with `cd /Users/varshinid/Downloads/rehabtwin && npm run dev`, then open `http://localhost:3000` and `http://localhost:3000/login`. Use only the fictional accounts below and synthetic movement data. If a healthy volunteer is used for camera positioning, stay within comfortable ranges and do not deliberately exceed limits. Do not use real patient information.

1. Sign in as `therapist.demo@kinora.invalid`, open the Demo Patient record, select/create the supported shoulder-abduction exercise, set individual targets and constraints, then capture a complete neutral–raise–return reference. Accept and preview the reference; confirm an interrupted attempt is rejected and camera tracks stop when capture ends.
2. Assign the accepted reference and prescription. Confirm it is attached to the correct exercise/patient and historical sessions are not changed by later prescription status changes.
3. Sign out and sign in as `patient.demo@kinora.invalid`. Deny camera access once and confirm a readable explanation and retry. Grant access and confirm framing instructions and the camera stream.
4. Calibrate front-on with shoulders, hips, elbows and wrists visible, both arms relaxed and the pose comfortable. Confirm repeated high-confidence samples are required. Hide a landmark or shift position and verify the calibration is rejected; retake and verify a fresh attempt.
5. Save calibration, reload the patient workspace and confirm the relative profile persists. Verify the therapist can view this assigned patient’s profile and unrelated accounts cannot. Confirm no raw frames/video are uploaded or stored.
6. Preview the procedural twin at front, quarter and side angles. Check relative proportions, articulated joints and anatomical left/right. Check WebGL unavailable/context-loss feedback and confirm the 2D reference/live assessment remains usable when the 3D preview fails.
7. Preview the therapist reference on the patient model. Confirm direction, side and timing are preserved and the display is clamped to the patient’s prescribed range. Test left/right and bilateral only where the current prescription supports them.
8. Start a comfortable patient session. Confirm the actual solid skeleton and dotted target are distinguishable, target phase follows the reference or prescribed range, and independent hard limits remain active. Obscure a landmark and verify assessment pauses/target comparison abstains, then confirm reacquisition.
9. Complete repetitions, stop or complete the session and save. Verify the camera indicator/stream releases after completion, navigation and unmount. Reload and confirm the saved session appears.
10. During a separate fictional session, interrupt network access during save. Confirm the visible unsaved state, restore connectivity, retry the same payload, and confirm one persisted session and one repetition set. Retry again and verify no duplicate. Refresh while unsaved and note the current tab-scoped recovery behavior; closing the tab may lose unsaved data.
11. Sign in as therapist and review session date, prescription, completed/target repetitions, tracking quality, observed angles, limits, compensation/feedback events and each persisted repetition. Check progress grouped by prescription and distinguish missing fields from zero values.
12. Submit a fictional patient concern with and without session association; review and respond as the therapist; verify the response appears to the patient and does not silently alter a prescription.
13. Repeat permission denial/retry, interrupted calibration/reference capture, camera navigation cleanup and tracking reacquisition. At 320, 375, 390, 768, 1024 and 1440 CSS pixels, check visible controls, no horizontal overflow, keyboard reachability, responsive forms/tables, print report and both theme modes.

These steps require a physical camera and user participation; no virtual or prerecorded feed can satisfy them. These checks remain engineering acceptance only, not clinical validation.

## Limits

Camera-derived angles and compensation flags are view-dependent estimates and are not clinical ground truth. The 3D model is procedural, based on relative monocular proportions, and is not an anatomical reconstruction. No clinical validation or production release is claimed.
