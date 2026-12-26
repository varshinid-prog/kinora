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

The assigned patient exercise route composes three mutually exclusive modes: Learn, Practice and Assessed. Learn shares one timestamp clock between the original pose-only therapist reference and a patient-proportioned 3D retarget. It only mounts the proportional model when the authenticated patient's saved calibration validates. Practice reuses the same live movement engine and is local-only; it does not call the session persistence action or change progress. Assessed mounts the persistence host and keeps its existing retry and idempotency boundary. The mode switch is locked while a live session is active so a camera/inference pipeline cannot be duplicated or abandoned mid-session.

`FullscreenRegion` wraps camera, playback, calibration, twin and exercise surfaces. Native fullscreen state follows `fullscreenchange`; unsupported/rejected requests use a fixed viewport fallback. Fullscreen is presentation state only and does not remount the camera/session children. Individual surfaces retain their existing resize and GPU cleanup paths.

The patient exercise route loads a validated `ExercisePrescription`, optional `ReferenceMotion` and optional `DigitalTwinProfile` through the authenticated patient profile. `PatientCalibration` collects repeated, reliable neutral `PoseFrame`s locally and emits the existing v1 profile shape; `savePatientCalibration` confirms the signed-in patient's linked record and upserts to the existing RLS-protected `digital_twins` row. `DigitalTwinViewer` is a client-only Three.js procedural articulated model. It scales torso and limb geometry from relative proportions, never absolute body measurements. Reference frames are mapped through the existing abduction observation, scaled to profile proportions and clamped to patient prescription limits. `LiveExerciseSession` shows a dotted target outline selected from the matching raising/target/lowering reference phase, or a prescribed midpoint target if no valid reference is loaded. Low tracking confidence abstains. No numeric comparison score is persisted. Session end still produces the existing `SessionSummary`, validated and atomically persisted with repetition observations through an authenticated `SECURITY INVOKER` RPC under RLS. Session IDs make retries idempotent; failed results are retained in memory and tab-scoped session storage. Raw video and live pose frames remain local and are never sent to the backend.

## Camera, analysis and visualisation
Use `getUserMedia`, explicitly handle denied/unavailable camera, unsupported browser and model load errors, and stop tracks/requestAnimationFrame on teardown. Keep inference independent of UI animation. Image landmarks are normalised to top-left origin; display mirroring is a renderer transform, never an anatomical relabel. World landmarks remain explicitly estimated. Smooth short-term jitter without hiding persistent deviations. Assessment has visible ready/limited/lost status and abstains when required landmarks fail confidence.

Biomechanics uses aspect-corrected image-space or cautiously interpreted world-space measures per exercise/view. Front abduction and side flexion are guided views. Validate degenerate vectors. Reference comparison selects poses from the same movement phase rather than raw frame index; dynamic time warping remains deferred. User-specific limits stay in prescription. Calibration requires at least 20 reliable samples over 1.2 seconds and relative stability checks; its monocular ratios are client-derived, dimensionless visual inputs, not verified anatomy. Three resources and animation frames are released on unmount. The 2D projected target overlay and 3D twin are separate representations and must not be described as full AR.

## Backend and security
Supabase Auth identifies accounts; a protected profile role references therapist/patient identity. `proxy.ts` refreshes SSR session cookies on login and workspace routes. `lib/supabase/account.ts` verifies the user with Supabase Auth and reads only the matching RLS-protected `profiles` row; therapist/patient route pages repeat role checks server-side. The sign-in action accepts email/password only and has no public registration or role selector. Accounts and profiles are provisioned by a trusted administrator; a valid Auth user without a supported profile role is rejected. RLS policies enforce patient ownership and therapist assignment. Never accept a client-provided role as authority or expose service keys. `lib/supabase/client.ts` and `server.ts` create SSR-aware clients only when public URL and publishable key are configured; otherwise they return null. Service inputs are validated at server boundaries. Reference, prescription, session and concern mutations use authenticated SSR clients and RLS. The existing Kinora Mumbai project has all migrations through `20261224192415_platform_concern_responses` applied; four fictional Auth users, their trusted profiles and isolated patient links exist. Concern responses and review timestamps are stored under the existing concern ownership policies.

## Errors and performance
Represent camera/model/tracking/persistence failures as explicit states; let users retry where safe. A save failure retains an actionable unsaved-session state in memory and tab-scoped session storage; it is not guaranteed after a tab/browser closes or storage is cleared. Use refs/canvas for frame rendering, throttle noncritical UI updates, reserve camera/canvas aspect ratio, lazy-load 3D and dispose GPU resources. Avoid decorative motion during inference. Test reduced motion and representative mobile widths.

## Public website and preferences
`app/page.tsx`, `/faq`, `/privacy`, `/terms` and `/search` are server-rendered public routes using the existing warm-neutral/teal identity. `components/site/` owns the responsive public header/footer, long-page scroll tools, theme/cookie preference controls and consent-gated optional analytics. Theme preference is stored locally as system/light/dark; `public/theme-init.js` applies the stored/system choice before paint. Cookie choice is stored locally and does not gate essential Supabase auth. Optional Vercel Analytics is imported only when an explicit public environment flag is true, optional consent is present, and the route is in the fixed public allowlist. UTM parameters are validated and retained in session storage only on those public routes after optional consent.

Public search matches fixed public descriptions. Authenticated search gets the SSR account and uses that same Supabase session to query RLS-protected exercises, prescriptions, concerns and (for therapists) assigned patient labels. Private results are not fetched with an admin client and search routes are noindex. The sitemap lists only `/`, `/faq`, `/privacy` and `/terms`; crawler rules exclude auth, search, development and clinical workspaces. The prototype legal pages explicitly state unresolved retention, deletion and support arrangements.

`next.config.ts` applies CSP, referrer, frame, MIME, permissions and opener headers. The pinned MediaPipe 0.10.32 loader, SIMD/fallback WASM pair and Lite model are served from same-origin versioned public assets; `script-src-elem`, `connect-src` and `worker-src` explicitly cover those requests without jsDelivr or Google Storage runtime origins. The Vercel Analytics script host is added only when the analytics build flag is enabled; development alone allows eval for the local Next toolchain. HSTS is emitted in production, with Vercel also enforcing HTTPS at the platform edge. No privileged environment value is used in the browser.

## Deployment and fallback
One Next.js deployment on Vercel, Supabase hosted database, HTTPS required for camera outside localhost. The app must run without credentials during foundation. If MediaPipe or WebGL fails, explain unavailability; do not silently substitute fake motion. The fallback for schedule pressure is genuine shoulder abduction with guided view, robust confidence pause and phase counting; defer other exercises, DTW, AI summaries and sophisticated retargeting.

## Limitations and research
Monocular pose estimates and 2D projection are view-dependent, not clinical measurements. The prototype cannot measure pain, forces, muscle activity, tissue damage, or safety. Thresholds require clinician configuration and are not clinically validated. Advanced arbitrary-view alignment and DTW are research/stretch work, not assumed implementation.
