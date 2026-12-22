# Kinora — Product Specification

## Purpose and product position
Home physiotherapy is difficult to supervise between visits. Generic videos cannot reflect an individual's prescribed range, movement constraints, or compensations. Kinora is a browser-based prototype through which a physiotherapist can author and prescribe a supported movement and review a patient's confidence-aware session observations. It assists professional care; it does not replace it. No official tagline has been selected; `NEXT_PUBLIC_PRODUCT_DESCRIPTION` centrally controls the neutral public description.

The core contribution is the integration of therapist-programmable exercise capture, a patient-specific functional digital twin, therapeutic movement envelopes, observable compensation rules, target skeletal guidance, quality-aware repetition assessment, longitudinal review, and patient concerns. No individual element is claimed to be unprecedented.

## Users and workflows
**Physiotherapist:** sign in; create/select a patient; review mobility and prior sessions; author a supported exercise; capture and preview one skeletal repetition; set side, camera view, ROM target and limit, repetitions, sets, tempo/hold and compensation rules; review/approve; assign; review session summaries, trends and concerns.

**Patient:** sign in; view assignments and instructions; calibrate a neutral pose; inspect a proportional skeletal twin and reference; position camera; start, pause or stop a session; view actual and target skeleton, angle, phase, reps, tracking status and concise feedback; report discomfort; review summary and progress.

## MVP scope and sequence
P0: therapist and patient portals; browser MediaPipe pose inference; angle calculations; therapist capture and playback; patient-specific prescriptions; supported compensation detection; repetition state machine; procedural skeletal twin and neutral calibration; live target overlay; confidence pause; session summary; Supabase persistence and RLS; HTTPS deployment. Shoulder abduction is mandatory and must reach end-to-end first. Shoulder flexion and elbow flexion follow only after it is stable.

P1 after P0: progress charts, concern reporting and structured optional summarisation, speech feedback, more exercise categories and richer analytics. P2: DTW, advanced camera orientation, multilingual speech, detailed replay and advanced avatar. Do not block core on P1/P2.

Out of scope: model training, photorealism, full musculoskeletal simulation, diagnosis, autonomous prescription/progression, hospital operations, appointments, payments, native apps, continuous raw video, unrestricted camera views.

## Functional requirements
### Pose and biomechanics
Use MediaPipe Tasks Vision in the browser through `getUserMedia`. Handle camera/model permissions and failures, cleanup, landmarks, visibility/presence, temporal smoothing, tracking confidence and camera guidance. Keep image-space and estimated world-space coordinates distinct; world estimates are not exact clinical 3D. Mirror preview consistently without reversing anatomy. Render overlays through canvas/refs, not per-frame React state.

Calculate vectors and joint angles with clamped dot products and zero-vector/missing-data handling. Define elbow clinical flexion as 0° extended (geometric included angle near 180°). Shoulder elevation is arm orientation relative to torso, not a global camera vertical. Estimate torso inclination, angular velocity, ROM and phase. Observable rules: abduction—torso lean, elbow flexion, max range, optionally reliable speed; flexion—trunk deviation, elbow flexion, max range; elbow flexion—upper arm displacement, torso deviation, max range. These are configurable prototype rules, not validated algorithms.

### Movement envelope and feedback
Prescription defines joint, side, view, target range/tolerance, maximum, torso/elbow limits, reps/sets, hold/speed and rules. Keep target achievement, prescribed limits, movement quality and confidence distinct. Below target is not automatically unsafe; inside target is not a safety guarantee. Discomfort must never trigger encouragement to increase ROM. Feedback is structured, temporally smoothed, prioritised and cooled down; tracking failure and discomfort outrank coaching.

### Motion capture and twin
Store sampled timestamped landmarks or joint orientations, not video. Validate sequences and handle missing frames; support playback interpolation/speed and persistence. One repetition suffices; therapist reviews before assignment. Digital twin is proportional kinematic geometry, not a photorealistic or absolute-scale model. Calibrate from multiple valid neutral frames with robust aggregation. Retarget orientations to patient segment lengths and constrain to prescription; do not call uniform coordinate scaling biomechanical retargeting.

### Comparison and session
MVP uses REST → RAISING → TARGET → LOWERING → REST state machine with angle thresholds, direction, hysteresis and timing. Avoid partial/noisy double counts, track peak, duration, hold and compensations, distinguish completed from criteria-meeting reps. Pause/invalidate on low confidence. DTW is deferred.

### Live overlay and portals
Live view shows webcam, actual skeleton and distinct prescribed target, angle/range, repetitions, phase, tracking and feedback, with immediate pause/stop controls. Initially require front view for abduction and side view for flexion; unsupported orientation prompts repositioning. A projected 2D overlay plus 3D twin is acceptable; do not claim calibrated AR. Therapist portal supports patient list/profile, authoring, prescriptions and session review. Patient portal supports assigned exercise, calibration, live exercise, summary, progress and concerns. Demo historical data must be labelled synthetic.

### Clinical communication
Keep original patient concern. Optional model may structure symptom, exercise, onset, patient-described severity, observations and review request, without diagnosis, treatment changes or invented facts. Core concern submission must work without an AI service.

## Non-functional, privacy and safety
Single deployable Next.js application; local CV/kinematics; Supabase for auth and persistence; no separate backend unless justified. Responsive, accessible, keyboard operable, reduced-motion aware and performant. Camera and movement estimates have limitations; do not determine medical safety, pain, muscle activation or tissue damage. Follow clinician instructions; treatment changes require approval; patient can stop. Low confidence pauses assessment. Discomfort pauses exercise and offers clinician contact. Health/motion data is sensitive; no real patient data in hackathon; no raw footage stored; RLS limits patients to own data and therapists to assigned patients; service keys remain server-only.

## Acceptance and demonstration
Shoulder abduction acceptance: therapist creates/saves and captures/replays a reference; two fictional patients have distinct constraints; assigned patient starts live camera session, sees angles/target, gets observable torso/elbow compensation feedback, counts completed and flagged reps, pauses on obscured landmarks, can stop/report concern, and produces a structured report visible to therapist. HTTPS deployment, no raw video upload, and database isolation are required. Do not claim clinical effectiveness.

Final demo: therapist creates abduction, captures and previews; assigns different envelopes to two fictional patients; one patient performs compliant and compensated reps; target overlay guides; obscured joint pauses assessment; session report is reviewed by therapist.
