# Movement engine and platform integration

## Branch audit

The latest inspected refs on 2026-12-25 are `feature/platform` at `4d465d329c44181e5065d846fe622fc521a09bdc`, `feature/movement-engine` at `92bbb68`, and `main` at `489d74db8ed799342654615ebfbb1cd18ff8d2d2`. Developer 1's branch contains Milestones 1–3 only: pose tracking/abduction assessment, reference capture/playback and live session assessment. No M4 calibration, procedural twin, target overlay or comparison export is present. This integration branch uses only those already documented contracts and leaves both developer branches untouched.

## Existing integrated exports

| Export | Platform mount | Contract / callback |
|---|---|---|
| `MotionRecorder` | Therapist assignment authoring | `MotionRecorderProps`: exercise type and side; emits a reviewed pose-only `ReferenceMotion`; typed capture errors |
| `ReferenceMotionPlayer` | Therapist patient profile and patient exercise page | Existing `motion` prop; user-controlled projected 2D playback |
| `LiveExerciseSession` | `components/patient-session/live-session-host.tsx` | Validated prescription plus optional profile/reference; feedback and one `SessionSummary`; session and repetition persistence remains in platform |
| `PatientCalibration` | Authenticated patient workspace | `PatientCalibrationProps`: `patientId`, `onComplete(DigitalTwinProfile)`, optional typed error; camera and pose-only sample lifecycle owned by the component |
| `DigitalTwinViewer` | Patient exercise preview and assigned therapist patient profile | `DigitalTwinViewerProps`: profile, optional reference/constraints, play state, ready/end/error callbacks; procedural Three.js articulated torso and arms |

The client camera estimator and biomechanics stay in `lib/pose` and `lib/biomechanics`; Next.js app code does not import those internals directly for calibration. Browser calibration is a guided, front-view neutral hold. At least 20 samples over at least 1.2 seconds are required, with joint confidence ≥0.75, both arms relaxed, visible shoulders/hips/elbows/wrists, plausible front geometry and median stability checks. Calibration outputs the existing `DigitalTwinProfile` v1 shape only. The profile stores dimensionless ratios, not body dimensions.

## Persistence and authorization

- Existing `digital_twins(patient_id, proportions, schema_version, calibrated_at)` table is reused; no new migration is required. Its primary key allows one current profile per patient. Recalibration replaces the prior profile; the schema has no calibration audit history.
- `savePatientCalibration` derives the patient row from the signed-in profile, validates the complete `DigitalTwinProfile`, verifies `patientId` matches that row and enforces the minimum sample count. The authenticated upsert remains subject to patient insert/update RLS. The app does not use service credentials.
- Read path parses only the current contract version and finite bounded ratios. A patient sees their own profile. An assigned therapist can read it through the existing patient assignment policy. Unrelated users receive no row.
- Client-generated measurements remain client-reported, just like the existing `SessionSummary`; the server validates shape, range, sample count, account and ownership but cannot independently prove a camera-derived proportion without uploading pose data. No raw frame/video is uploaded.

## Retargeting and overlays

- `twinDimensions` converts the four existing ratios to torso-relative shoulder width and segment lengths. The torso is a normalized rendering unit; it is not scaled to real physical height.
- `retargetReferenceFrame` uses the existing front-view abduction observation, confidence threshold, anatomical side, elbow articulation and source frame timestamps. The Three.js preview plays source timing and caps observed elevation at the current prescription's target maximum, hard prescribed maximum and any tighter enabled movement limit.
- During live assessment, high-confidence frames select the nearest reference pose from the matching raising/target/lowering phase. Without a valid reference, a prescribed midpoint target is shown. Without a matching calibration, the existing live assessment continues and the target overlay is omitted. Tracking loss also removes the target outline.
- Solid overlay strokes indicate tracked pose; dotted rust strokes indicate phase-matched retargeted or prescribed target pose. This is projected visual guidance, not calibrated AR. There is no DTW, numerical deviation score, automated prescription change, or persisted comparison measurement; those fields do not exist in the shared session contract.
- The 3D preview exposes Front and Side viewing angles through a segmented control. Changing angle updates the existing camera without restarting the model/playback. The calibrated procedural silhouette uses relative proportions and articulated shoulders/elbows; it is not a photorealistic reconstruction or clinically accurate anatomy.

## Remaining dependencies and acceptance

1. Real Supabase password sign-in with all four fictional users and real-JWT digital-twin checks passed: owner upsert/read and assigned therapist read succeeded; unrelated patient and therapist reads and patient insert/update were denied. The one synthetic profile row was deleted and the table returned to its original empty state. This verified database access directly through Supabase clients, not through the new browser calibration UI.
2. Pure calibration/retarget tests passed for reliable multi-frame estimation, invalid confidence, unstable samples, profile-based dimensions, segment lengths, side preservation, phase matching and prescription clamping. Live calibration save failure/retry and camera permission/cleanup still require browser interaction.
3. Exercise the 3D viewer in WebGL-capable Chrome and test the clear unsupported-WebGL fallback, context-loss message, resize and disposal.
4. At 375/768/1024/1440 px, check focus order, touch target sizing, canvas/model resize, labels and no horizontal overflow. No automated axe dependency is currently installed.
5. Physical webcam acceptance remains necessary for actual body positioning, anatomical side display, camera release, tracking continuity and a real therapist→patient→therapist reference/session workflow. Synthetic tests are not physical acceptance.

## Merge and release procedure

1. Keep this work on `feature/final-integration`; do not modify or push to `feature/movement-engine` or `feature/platform`.
2. Run `npm ci`, typecheck, lint, the full test suite, production build and `git diff --check`. Review the added dependency and additive prop types alongside both feature branches.
3. Verify the hosted Supabase migration history and RLS tests. No schema migration was added in this integration; M4 RLS checks used genuine fictional-user JWTs and left no fixture rows.
4. Have both developers review integration behavior and its use of existing shared contracts. Open an ordinary, non-force pull request from the final integration branch after review; do not merge to `main` or deploy until the owner explicitly approves.
5. Before release, restore Vercel authentication, verify environment variables, and complete the physical webcam checklist on a protected HTTPS preview.

## Public platform completion (2026-12-26)

- Added `/`, `/faq`, `/privacy`, `/terms`, `/search`, a custom 404, generated `robots.txt` and generated `sitemap.xml`. Only public informational routes are listed; auth, private workspaces, development and search are noindex/disallowed.
- Added system/light/dark theme persistence, accessible optional-cookie choices, public-only Vercel Analytics gating, public-consent-only UTM capture, responsive mobile navigation, skip link, reading progress and back-to-top.
- Search is role-aware through signed-in Supabase queries and existing RLS; patient results remain patient-scoped and therapist search remains assigned-patient-scoped. No shared data contract or migration changed.
- `next.config.ts` now emits CSP and security headers compatible with this app’s Supabase and MediaPipe hosts. Production HTTPS was observed at the previously reported Vercel URL: HTTPS 200 and HTTP 308 to HTTPS. Vercel project settings and environment variables were not re-read because this environment has no Vercel CLI/account connection.
- The new local UI and public routes still need real-browser viewport/keyboard and authenticated browser acceptance. No physical webcam acceptance is implied by the automated suite.
- Native browser confirmation protects therapist actions that complete or cancel a prescription; historical sessions remain unchanged. There is no public contact form or floating contact action because no verified support destination exists.
