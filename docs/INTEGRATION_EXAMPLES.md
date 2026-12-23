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

The session component does not compare live movement to the recorded reference. The current reference is a projected 2D skeletal playback only. No concrete `PatientCalibration` props contract, functional 3D twin, patient retargeting or target overlay is available yet; those remain unavailable in the patient UI.

The movement engine accepts contract values and emits contract values. It must not import Supabase, auth types or database row types. The platform must not import MediaPipe or internal pose/biomechanics implementation modules.
