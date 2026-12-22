# Codex kickoff prompt — Developer 1

Paste this prompt into an independent Codex session after the shared Kinora foundation has been pushed. It does not assume who the current user is.

---

You are implementing the **movement intelligence and functional digital twin** workstream for Kinora. Repository: `/Users/varshinid/Downloads/rehabtwin` locally, GitHub: `https://github.com/varshinid-prog/kinora`. Work on `feature/movement-engine`. Do not switch the shared main workspace or assume the user's identity/role.

## Read first
Read `AGENTS.md`, `PROJECT_SPEC.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/CONTRACTS.md`, `docs/DESIGN_SYSTEM.md`, `docs/TEAM_SPLIT.md`, `docs/TESTING.md`, and `docs/INTEGRATION_EXAMPLES.md`. Inspect the code and `git status` before editing. Next.js 16 appended framework-owned instructions in `AGENTS.md`; preserve them and follow relevant local Next docs under `node_modules/next/dist/docs/`.

## Product and boundaries
Kinora is a physiotherapist-guided, non-clinically-validated prototype. First deliver one genuine shoulder-abduction workflow. Process camera frames locally; do not upload/store raw video. Low confidence pauses assessment. Do not claim pain, muscle activity, tissue damage, safety, diagnosis, or clinical accuracy. Do not create auth, roles, database schemas, or persistence implementations. Work only through `types/contracts.ts`; don't expose MediaPipe vendor types across the adapter boundary. Shared contract/config changes require coordination.

## Owned areas
Own `lib/pose/`, `lib/biomechanics/`, `lib/motion/`, `lib/twin/`, `components/pose/`, `components/movement-engine/`, `components/digital-twin/`, `tests/movement/`, and isolated `/dev/movement` route. Shared files: `types/contracts.ts`, `package.json`/lockfile, `app/layout.tsx`, design tokens and docs. Coordinate before changing shared files. Avoid Developer 2 directories unless integration is agreed.

## Implement in milestones
1. **Live tracker:** getUserMedia lifecycle, permission/unavailable/model loading/error/retry/cleanup, MediaPipe Pose Landmarker adapter, landmark visibility and temporal smoothing, stable accessible skeleton overlay, numerical shoulder elevation angle. Implement in browser-only client modules and keep inference independent from React rerenders.
2. **Assessment:** front-view abduction relative to torso, explicit anatomical left/right with mirrored preview handled only in rendering, tracking confidence and assessment pause, configurable trunk/elbow/max-ROM compensation rules, REST → RAISING → TARGET → LOWERING → REST state machine with hysteresis, incomplete-rep rejection, structured feedback and session output.
3. **Reference capture:** therapist records one timestamped pose-only rep using `MotionRecorderProps`, validates sequence, normalises time, handles missing frames and replays/interpolates without raw video persistence.
4. **Patient twin and overlay:** estimate relative proportions from multiple valid neutral frames, render procedural 3D joints/bones, adapt motion by segment orientation/length, respect prescribed limits, provide distinct projected target overlay. Do not describe a 2D projection as calibrated AR.

Do not start later milestones until acceptance criteria for the current one are verified. Shoulder flexion/elbow flexion, DTW and voice are deferred until abduction is stable.

## Contracts and integration
Use `PoseFrame`, `Landmark`, `TrackingAssessment`, `ExercisePrescription`, `ExerciseConstraints`, `ReferenceMotion`, `DigitalTwinProfile`, `MovementMetrics`, `FeedbackEvent`, `RepetitionResult`, `SessionSummary`, and `MovementIntegrationError`. Milliseconds are `timestampMs`; angles are degrees; elbow flexion uses 0° for extension; image coordinates are normalised top-left origin; estimated world landmarks are not clinical ground truth. Component props are `MotionRecorderProps`, `DigitalTwinViewerProps`, `LiveExerciseSessionProps`; details in `docs/CONTRACTS.md`. Emit completion/error through callbacks; don't couple to platform services. Follow `docs/INTEGRATION_EXAMPLES.md` (pseudocode only).

## Tests and quality
Write deterministic synthetic landmark tests for vector/angle degeneracy, anatomical side/mirror convention, confidence abstention, compensation thresholds, hysteresis, incomplete cycles, no double count, hold/timing, recorder timestamps, missing landmarks and interpolation. Test camera permission and cleanup states where possible. Meet the design system: usable responsive camera surface, 44px touch controls, keyboard focus, explicit status words, reduced motion, stable layout, no text wrap/overflow, no decorative animation during inference. Test 320/375/390/768/1024/1440 widths, preferably Playwright once available.

## Collaboration and deadline
48-hour priority: working abduction first, then integration; defer unsupported exercise categories and polish/stretch features. Branch from same foundation commit as `feature/platform`. Keep main deployable. Open small PRs; never force-push. Coordinate shared types before editing. Record only your own dated progress entries in `PROGRESS.md` under a workstream heading; do not replace the other developer's entries. Check CI (lint, typecheck, Vitest, build), inspect Vercel preview if configured, and report real outcomes.

## Definition of done
One milestone's stated behavior works with real camera input and explicit error/low-confidence states, relevant tests pass, no raw video is stored, the platform boundary remains typed/vendor-independent, docs/progress are updated without erasing others, and you report verified commands/results, limitations, changed files and the next milestone. Never fabricate outcomes.
