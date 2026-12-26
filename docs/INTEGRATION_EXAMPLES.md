# Movement engine integration

The movement components are now integrated through the existing contract boundary. The therapist assignment form imports `MotionRecorder` and `ReferenceMotionPlayer` from `@/components/movement-engine`. A recording is accepted only after in-memory playback review; the server calls `validateReferenceMotion`, verifies side/type/ID, then saves it in the same transaction as its approved exercise and prescription. Raw video and camera frames remain local.

The patient exercise route imports `LiveExerciseSession` through the same barrel inside `components/patient-session/live-session-host.tsx`. The server route first resolves the signed-in patient's active prescription and approved shoulder-abduction exercise. The host retains the exact summary and calls `app/patient/actions.ts`; save retries reuse the same summary and session ID. The database RPC validates the active prescription and patient ownership, then inserts the session and repetitions atomically under invoker security and RLS.

```tsx
import { LiveExerciseSession, MotionRecorder, ReferenceMotionPlayer } from "@/components/movement-engine";

// Platform route code passes validated contract values and owns persistence.
<MotionRecorder exerciseType="shoulder_abduction" affectedSide={side}
  onRecordingComplete={acceptAfterReview} onError={showCaptureError} />

<ReferenceMotionPlayer motion={savedMotion} />

<LiveExerciseSession key={`${prescription.id}:${attempt}`}
  prescription={prescription} onSessionComplete={saveAndRetainOnFailure}
  onFeedback={recordCurrentFeedback} onError={showSessionError} />
```

The patient route loads the prescription-linked reference and the patient’s saved `DigitalTwinProfile` through the authenticated SSR client and RLS. `TwinPreview` applies the profile to relative segment proportions and clamps reference poses to prescription limits. `LiveExerciseSession` uses phase-matched reference samples for the dotted target when calibration, reference and tracking are valid; without them, it omits the personalised overlay and preserves live assessment. It provides visual guidance only and does not calculate a numeric similarity score or clinical measurement.

The movement engine accepts contract values and emits contract values. It must not import Supabase, auth types or database row types. The platform must not import MediaPipe or internal pose/biomechanics implementation modules.
