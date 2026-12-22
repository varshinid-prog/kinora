# Movement engine integration examples

These are intentionally marked **pseudocode** because the movement components are not implemented yet. Prop names and payloads correspond to the real interfaces exported from `types/contracts.ts`. Do not add these imports to executable product files until the movement workstream provides the components.

```tsx
// PSEUDOCODE — illustrative integration only; components are not implemented.
import type {
  DigitalTwinProfile,
  ExercisePrescription,
  ReferenceMotion,
  SessionSummary,
} from "@/types/contracts";
import {
  DigitalTwinViewer,
  LiveExerciseSession,
  MotionRecorder,
} from "@/components/movement-engine";

function ExerciseAuthoring({ exerciseType, affectedSide }: AuthoringProps) {
  const handleRecordingComplete = (referenceMotion: ReferenceMotion) => {
    // Pass validated pose-only motion to the platform service for persistence.
  };
  return <MotionRecorder exerciseType={exerciseType} affectedSide={affectedSide}
    onRecordingComplete={handleRecordingComplete} />;
}

function PatientExercise({ prescription, referenceMotion, twinProfile }: {
  prescription: ExercisePrescription;
  referenceMotion?: ReferenceMotion;
  twinProfile?: DigitalTwinProfile;
}) {
  const handleSessionComplete = (summary: SessionSummary) => {
    // Platform service persists the structured summary; raw video never leaves the device.
  };
  return <>
    <DigitalTwinViewer profile={twinProfile} motion={referenceMotion} />
    <LiveExerciseSession prescription={prescription} referenceMotion={referenceMotion}
      twinProfile={twinProfile} onSessionComplete={handleSessionComplete} />
  </>;
}
```

The movement engine accepts contract values and emits contract values. It must not import Supabase, auth types, or database row types. The platform must not import MediaPipe types or internal biomechanics modules.
