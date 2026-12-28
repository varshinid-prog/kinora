# Shared contracts (v1.0.0)

Source of truth is `types/contracts.ts`. Runtime validation starts with Zod schemas there. No `any`; use explicit optionality and discriminated statuses. Contract changes must be coordinated, reviewed by both workstreams, versioned when persisted shape/semantics change, and reflected in fixtures/docs.

The final public-site work does not change persisted or shared movement contracts. Search results are presentation-only summaries selected through the existing authenticated Supabase client and RLS; theme, consent and UTM preferences remain browser-local.

## Units and conventions
- `timestampMs`: monotonic milliseconds relative to the session for frames/events; ISO-8601 UTC strings for persisted lifecycle timestamps.
- `Landmark.x/y`: normalised image coordinates [0,1], origin top-left; `z` only when supplied by estimator. Image-space and estimated world-space arrays are distinct. World space is not clinical ground truth.
- `visibility`/`presence` and `TrackingAssessment.confidence`: [0,1]. Missing landmarks are omitted and named in `missingLandmarks`; do not impute for safety-critical evaluation.
- `mirroredForDisplay` describes presentation only. Anatomical `left`/`right` stay subject-relative.
- Angles are degrees. Elbow flexion is clinical convention (0° extended); shoulder elevation is relative to torso. Exercise/view-specific conventions must be documented by engine.

## Data shapes
`ExercisePrescription` holds patient id, supported type, side, recommended view, clinician-approved `ExerciseConstraints`, approver and approval time. The envelope separates target min/max/tolerance, hard prescribed maximum, torso/elbow deviations, dosage/hold/speed and enabled rules. `ReferenceMotion` contains normalised relative frame times, pose landmarks and confidence only, plus schema version. `DigitalTwinProfile` contains relative ratios and sample count, never an asserted absolute body measurement. `MovementMetrics` keeps primary angle, compensations, phase and tracking separate. `RepetitionResult` distinguishes completion, target achievement, prescribed-limit compliance and compensation events. `SessionSummary` records counts, events, tracking quality, patient stop and discomfort without claiming safety. New assessed sessions also carry an optional `prescriptionSnapshot` with the exact exercise text, side/view, reference ID and constraints used when the session began; older sessions without that field are reviewed with an explicit legacy-context label.

## Integration interfaces
Concrete prop interfaces are exported from `types/contracts.ts`: `MotionRecorderProps`, `PatientCalibrationProps`, `DigitalTwinViewerProps`, `LiveExerciseSessionProps`, and `MovementIntegrationError`. `MotionRecorder`, `ReferenceMotionPlayer` and `LiveExerciseSession` are exported from `components/movement-engine/index.ts`; `PatientCalibration`, `DigitalTwinViewer`, and `TwinPreview` are exported from `components/digital-twin/index.ts`. The twin renderer accepts `profile`, optional validated `motion` and optional clinician `constraints`; playback completion and render failures use callbacks. The session accepts optional reference and twin data and draws a constrained target outline only when calibration is valid; phase-matched reference samples are used when present, otherwise a prescribed midpoint target is drawn. No comparison score is persisted.

The assigned exercise workspace composes these shared contracts without changing `types/contracts.ts`. Its internal synchronized playback clock provides matching reference timestamps to the 2D player and personalized 3D twin. A profile is accepted only when schema-valid and owned by the active prescription's patient. Learn and Practice do not persist session summaries; only the Assessed mode renders `LiveSessionHost` and can invoke the session save action. Practice results are component-local and are discarded when leaving the mode.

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

The platform consumes the existing movement components without importing MediaPipe or private engine state. Calibration collects multiple confidence-gated neutral frames in the browser, emits only the existing `DigitalTwinProfile` shape, and saves through the authenticated patient action to `digital_twins`. Ratios are relative to torso length and represent a simplified monocular view; raw frames/video are not sent or persisted. The procedural Three.js renderer scales articulated segment geometry from the profile. Reference retargeting uses the existing abduction observation and pose-only `ReferenceMotion`, preserves its duration/side, selects samples within the live movement phase, and clamps elevation to the prescription. This is visual guidance only; no numeric comparative metric was added to `SessionSummary` or stored.
