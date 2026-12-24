# Shared contracts (v1.0.0)

Source of truth is `types/contracts.ts`. Runtime validation starts with Zod schemas there. No `any`; use explicit optionality and discriminated statuses. Contract changes must be coordinated, reviewed by both workstreams, versioned when persisted shape/semantics change, and reflected in fixtures/docs.

## Units and conventions
- `timestampMs`: monotonic milliseconds relative to the session for frames/events; ISO-8601 UTC strings for persisted lifecycle timestamps.
- `Landmark.x/y`: normalised image coordinates [0,1], origin top-left; `z` only when supplied by estimator. Image-space and estimated world-space arrays are distinct. World space is not clinical ground truth.
- `visibility`/`presence` and `TrackingAssessment.confidence`: [0,1]. Missing landmarks are omitted and named in `missingLandmarks`; do not impute for safety-critical evaluation.
- `mirroredForDisplay` describes presentation only. Anatomical `left`/`right` stay subject-relative.
- Angles are degrees. Elbow flexion is clinical convention (0° extended); shoulder elevation is relative to torso. Exercise/view-specific conventions must be documented by engine.

## Data shapes
`ExercisePrescription` holds patient id, supported type, side, recommended view, clinician-approved `ExerciseConstraints`, approver and approval time. The envelope separates target min/max/tolerance, hard prescribed maximum, torso/elbow deviations, dosage/hold/speed and enabled rules. `ReferenceMotion` contains normalised relative frame times, pose landmarks and confidence only, plus schema version. `DigitalTwinProfile` contains relative ratios and sample count, never an asserted absolute body measurement. `MovementMetrics` keeps primary angle, compensations, phase and tracking separate. `RepetitionResult` distinguishes completion, target achievement, prescribed-limit compliance and compensation events. `SessionSummary` records counts, events, tracking quality, patient stop and discomfort without claiming safety.

## Integration interfaces
Concrete prop interfaces are exported from `types/contracts.ts`: `MotionRecorderProps`, `DigitalTwinViewerProps`, `LiveExerciseSessionProps`, and `MovementIntegrationError`. `MotionRecorder`, `ReferenceMotionPlayer` and `LiveExerciseSession` are implemented and exported by `components/movement-engine/index.ts`. The renderer uses `profile`/`motion`; session accepts `prescription`, optional `referenceMotion` and `twinProfile`, then emits feedback, summary and typed errors. Components must avoid Supabase/vendor types. `DigitalTwinViewer` and calibration components are not implemented. See `docs/INTEGRATION_EXAMPLES.md`, explicitly labelled pseudocode.

Calibration modules should expose `add(frame: PoseFrame)` and return a `DigitalTwinProfile` only after enough valid neutral frames; insufficient frames must return a typed error. Internal recorder mechanics may use `start/push/stop/reset`, but the component boundary is callback based and emits a validated `ReferenceMotion`.

## Failure semantics
Camera permission/model failure is explicit and recoverable. Tracking `limited` means coaching is constrained; `lost` means assessment phase/count freezes and feedback requests repositioning. Persistence failure preserves a local unsaved result and reports save status. Patient discomfort takes priority and stops movement coaching. Invalid motion/schema must be rejected before persistence.

## Example
```ts
const envelope: ExerciseConstraints = {
  targetMinDegrees: 65, targetMaxDegrees: 85, targetToleranceDegrees: 8,
  prescribedMaxDegrees: 95, maxTorsoDeviationDegrees: 10,
  maxElbowFlexionDegrees: 18, repetitions: 8, sets: 2, holdDurationMs: 500,
  rules: [{ key: "torso_deviation", enabled: true }],
};
```

## Platform integration status

Developer 2 consumes `MotionRecorder`, `ReferenceMotionPlayer` and `LiveExerciseSession` through the existing barrel and shared prop types. The accepted therapist motion is validated by `validateReferenceMotion` on the server. Session summaries are validated as client-reported observations and persisted with feedback events and repetition start/end offsets. The platform loads an optional stored twin profile through the actual `DigitalTwinProfile` shape, but no `PatientCalibration` component props interface or functional digital-twin viewer is currently exported; calibration, 3D retargeting, target overlays and reference comparison remain deferred.
