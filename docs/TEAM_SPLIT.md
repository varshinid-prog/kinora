# Two-workstream responsibility split

Roles are proposed workstreams; no person is assigned until the team decides.

## Developer 1 — movement intelligence and twin
Owns `lib/pose/`, `lib/biomechanics/`, `lib/motion/`, `lib/twin/`, `components/pose/`, `components/movement-engine/`, `components/digital-twin/`, `tests/movement/`, and isolated `/dev/movement` route. Delivers camera/MediaPipe adapter, confidence, calculations, compensation, phase counter, pose-only recording/playback, calibration, procedural geometry, retargeting and target overlay. Depends on contracts and prescription data but can use clearly marked synthetic fixtures. Provides `LiveExerciseSession`, `MotionRecorder`, calibration and twin interfaces from `docs/CONTRACTS.md`. Done means deterministic tests, permission/lost-tracking states, cleanup and no video persistence.

## Developer 2 — platform/product
Owns `app/`, `components/ui/`, `components/dashboard/`, `components/exercise-studio/`, `lib/services/`, `lib/supabase/`, `supabase/`, `tests/platform/` and deployment docs. Delivers app shell, auth/RLS, patient/therapist workflow, prescription/assignment, session persistence/review, analytics, concerns, responsive product surfaces and deployment. Can work with typed mock engine adapters clearly labelled synthetic. Integrates through `types/` and callbacks, never MediaPipe internals.

## Shared files and balance
`types/contracts.ts`, package/config files, root layout/tokens and `docs/` are shared; changes require explicit coordination. Workload is asymmetric: camera/pose/biomechanics/twin is a high-risk concentration for Developer 1; Developer 2 has broad auth/data/UI/deploy work. To reduce critical path, Developer 2 should take isolated concerns/analytics only after core assignment/session and help with test fixtures/integration. Developer 1 should defer secondary exercise types and advanced retargeting until abduction is demonstrated. Do not silently transfer ownership.

## GitHub and deployment workflow
Repository: `https://github.com/varshinid-prog/kinora`. `main` is the only production branch and must remain deployable. D1 owns `feature/movement-engine`; D2 owns `feature/platform`. Branches start from the same verified foundation commit. Each developer opens a PR to `main`; require CI (npm ci, lint, typecheck, unit tests, build) and the other developer's review for shared-file changes. Use squash or merge commits consistently with repo policy; never force-push. Resolve conflicts by preserving both changes and coordinating shared contracts, not deleting unfamiliar code.

Shared contract changes require a short agreed proposal, update `types/contracts.ts`, contract tests and `docs/CONTRACTS.md`, then land before both integrations. Vercel PR preview behavior is pending a linked Vercel project/Git integration; once configured, every PR should be checked at its generated preview URL and only reviewed `main` reaches production. Keep secrets out of preview logs and don't use real patient data.

## Milestones
Hours 0–3 shared foundation/contracts; 3–12 independent camera+abduction math and platform shell/schema; 12–24 repetition/confidence plus prescription/session integration; by hour 24 one abduction flow; 24–34 calibration/twin/overlay and therapist review; 34–42 integration/accessibility/security/stabilisation; 42–48 freeze features, verify HTTPS demo, rehearse and prepare fallback recording. Include rest and integration buffers. Branches `feature/movement-engine` and `feature/platform`; merge via review, keep main deployable.
