# Architecture

## System overview
```mermaid
flowchart LR
  UI[Next.js portals and studio] -->|typed contracts| Engine[Browser movement session]
  Cam[Camera stream] --> Pose[MediaPipe pose adapter]
  Pose --> Frames[PoseFrame / confidence]
  Frames --> Bio[Pure biomechanics and phase assessment]
  Bio --> View[Canvas overlay and procedural twin]
  Bio --> Summary[SessionSummary]
  UI --> Services[Platform service interfaces]
  Services --> Auth[Supabase Auth]
  Services --> DB[(Supabase PostgreSQL + RLS)]
  Summary --> Services
```

## Boundaries and data flow
`app/` contains route composition and server-renderable shell. Browser camera, MediaPipe, canvas and WebGL are client-only modules, loaded dynamically with SSR disabled where required. `lib/pose` adapts MediaPipe outputs into `PoseFrame`; it does not leak vendor types. `lib/biomechanics` is pure TypeScript and owns angle, confidence, compensation and phase logic. `lib/motion` records/interpolates pose-only frames. `lib/twin` calibrates proportions and maps segment orientations to procedural joints/bones. Components consume contracts and callbacks. `lib/services` owns persistence use cases; `lib/supabase` owns clients and never enters movement modules.

The patient exercise route loads a validated `ExercisePrescription` and optional `ReferenceMotion` through the authenticated patient profile. `getPatientPrescriptionContext` has a typed `DigitalTwinProfile | null` boundary and rejects malformed or mismatched stored profiles; there is no calibration UI or twin viewer yet. The current host mounts `LiveExerciseSession` with the prescription only. Reference playback remains separate from live assessment. Pose frames produce metrics and events; low tracking confidence pauses phase advancement; session end produces `SessionSummary`, validated and atomically persisted with repetition observations through an authenticated `SECURITY INVOKER` RPC under RLS. Session IDs make retries idempotent; failed results are retained in memory and tab-scoped session storage. Raw video and live pose frames remain local and are never sent to the backend.

## Camera, analysis and visualisation
Use `getUserMedia`, explicitly handle denied/unavailable camera, unsupported browser and model load errors, and stop tracks/requestAnimationFrame on teardown. Keep inference independent of UI animation. Image landmarks are normalised to top-left origin; display mirroring is a renderer transform, never an anatomical relabel. World landmarks remain explicitly estimated. Smooth short-term jitter without hiding persistent deviations. Assessment has visible ready/limited/lost status and abstains when required landmarks fail confidence.

Biomechanics uses aspect-corrected image-space or cautiously interpreted world-space measures per exercise/view. Front abduction and side flexion are guided views. Validate degenerate vectors. Compare by movement phase, not raw frame index. User-specific limits stay in prescription. Procedural twin uses calibrated relative lengths, not absolute dimensions. The 2D projected target overlay and 3D twin are separate representations and must not be described as full AR.

## Backend and security
Supabase Auth identifies accounts; a protected profile role references therapist/patient identity. `proxy.ts` refreshes SSR session cookies on login and workspace routes. `lib/supabase/account.ts` verifies the user with Supabase Auth and reads only the matching RLS-protected `profiles` row; therapist/patient route pages repeat role checks server-side. The sign-in action accepts email/password only and has no public registration or role selector. Accounts and profiles are provisioned by a trusted administrator; a valid Auth user without a supported profile role is rejected. RLS policies enforce patient ownership and therapist assignment. Never accept a client-provided role as authority or expose service keys. `lib/supabase/client.ts` and `server.ts` create SSR-aware clients only when public URL and publishable key are configured; otherwise they return null. Service inputs are validated at server boundaries. Reference, prescription, session and concern mutations use authenticated SSR clients and RLS. The existing Kinora Mumbai project has all migrations through `20261224192415_platform_concern_responses` applied; four fictional Auth users, their trusted profiles and isolated patient links exist. Concern responses and review timestamps are stored under the existing concern ownership policies.

## Errors and performance
Represent camera/model/tracking/persistence failures as explicit states; let users retry where safe. A save failure retains an actionable unsaved-session state in memory and tab-scoped session storage; it is not guaranteed after a tab/browser closes or storage is cleared. Use refs/canvas for frame rendering, throttle noncritical UI updates, reserve camera/canvas aspect ratio, lazy-load 3D and dispose GPU resources. Avoid decorative motion during inference. Test reduced motion and representative mobile widths.

## Deployment and fallback
One Next.js deployment on Vercel, Supabase hosted database, HTTPS required for camera outside localhost. The app must run without credentials during foundation. If MediaPipe or WebGL fails, explain unavailability; do not silently substitute fake motion. The fallback for schedule pressure is genuine shoulder abduction with guided view, robust confidence pause and phase counting; defer other exercises, DTW, AI summaries and sophisticated retargeting.

## Limitations and research
Monocular pose estimates and 2D projection are view-dependent, not clinical measurements. The prototype cannot measure pain, forces, muscle activity, tissue damage, or safety. Thresholds require clinician configuration and are not clinically validated. Advanced arbitrary-view alignment and DTW are research/stretch work, not assumed implementation.
