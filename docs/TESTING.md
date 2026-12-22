# Testing and validation

Foundation currently tests Zod contract acceptance/rejection. It does not establish clinical effectiveness or safety.

## Platform foundation status
- `lib/auth/roles.test.ts` covers accepted database roles, role-to-route mapping and cross-role workspace denial.
- `lib/auth/credentials.test.ts` covers email/password input bounds and invalid values.
- Production-start smoke checks confirmed the public login route responds and unauthenticated therapist/patient routes redirect to sign-in.
- Supabase currently has no Auth users. Signed-in routing, account provisioning and multi-user RLS denial still need fictional test accounts before those behaviors can be exercised end-to-end.

## Required layers
- Pure movement unit tests: vector/angle math, zero vectors, elbow convention, coordinate/mirror conventions, shoulder relative orientation, confidence, thresholds and each compensation rule.
- Deterministic synthetic landmark sequences: neutral, raising/target/lowering, incomplete cycle, jitter, torso lean, elbow flexion and missing/occluded joint.
- State machine: hysteresis, direction, hold, complete vs target-meeting, no duplicate counts, lost tracking freeze/resume semantics.
- Motion recorder/player: timestamp normalisation, sampling, sparse/missing frames, schema validation, interpolation and playback speed.
- Component integration: camera permission denied, unavailable device, model load error, cleanup, pause/stop and save failure; accessible focus/status announcements.
- Platform/security: auth role provisioning, patient isolation, therapist assignment, RLS cross-access denial, migration application and malformed payload limits.
- Frontend: 320/375/390/768/1024/1440 widths, no horizontal overflow, keyboard, contrast, loading/empty/error, metadata privacy, reduced motion, camera/overlay resize alignment and console/hydration checks.
- Performance: measure inference/UI responsiveness and animation frame pacing on target hardware; simplify effects on sustained <24 FPS. Do not claim 60 FPS without measurement.
- Release: production build, HTTPS camera permissions, deployment URL and DB policies verified; manual full demo checklist in `PROJECT_SPEC.md`.

When meaningful references/annotations exist, measure angle error, compensation detection and feedback latency; do not invent metrics. Synthetic fixtures and data must be identified as synthetic. Avoid tests that only assert static implementation details.
