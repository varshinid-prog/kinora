# Developer 1 → Developer 2 integration checklist

## Branch inspection

Checked `origin/feature/movement-engine` at `92bbb68` (2026-12-23). Its movement README documents reference capture/playback and live exercise assessment. No stable Milestone 4 calibration, twin, target-overlay or reference-comparison exports are present. `feature/platform` already contains the merged Milestone 3 exports; do not import movement internals or create substitutes.

## Existing integrated exports

| Export | Platform mount | Existing shared boundary |
|---|---|---|
| `MotionRecorder` | Therapist assignment authoring | `MotionRecorderProps`: `exerciseType`, `affectedSide`, `onRecordingComplete(ReferenceMotion)`, optional typed `onError` |
| `ReferenceMotionPlayer` | Therapist review and patient exercise detail | Existing `motion` prop; playback remains user-controlled and pose-only |
| `LiveExerciseSession` | `components/patient-session/live-session-host.tsx` | `LiveExerciseSessionProps`: `prescription`, optional `referenceMotion`, optional `twinProfile`, `onFeedback`, `onSessionComplete(SessionSummary)`, optional typed `onError` |

The current patient host mounts `LiveExerciseSession` with the validated prescription. It persists only the structured summary/repetitions. Do not pass reference or twin as if they were actively used by this engine.

## Future Milestone 4 requirements

- **Calibration component:** Developer 1 must document a stable callback contract based on `DigitalTwinProfile`; do not invent `PatientCalibration` props before that exists. After review, platform should mount it from the patient calibration section on the therapist patient profile and/or patient exercise setup.
- **Calibration persistence:** use existing `digital_twins(patient_id, proportions, schema_version, calibrated_at)`. Save only a validated shared `DigitalTwinProfile` for the signed-in patient; preserve patient ownership RLS. Therapist reads must be limited to assigned patients. Decide whether a recalibration replaces the current row and how audit history is retained before adding schema.
- **Digital twin loading:** `getPatientPrescriptionContext` now exposes `DigitalTwinProfile | null` after checking schema version, finite positive ratios, integer sample count and timestamp. It does not render a viewer. Pass this typed value only once Developer 1 documents the viewer prop and rendering readiness callbacks.
- **Reference motion:** an accepted `ReferenceMotion` is already saved against the authored exercise and prescription and is loaded/validated for patient playback. No raw frames go into the session row. Confirm new M4 contracts retain the persisted `contractVersion` and exercise/side match.
- **Target overlay:** the platform owns validated prescription constraints and reference/twin context. Mount an engine-exported overlay inside the documented live session layout only after Developer 1 defines its props/callbacks. Do not compute a competing overlay in platform code.
- **Reference comparison:** no current component performs it. Any future comparison must be explicitly described by Developer 1, keep reference playback separate from measured results, and persist only fields added through reviewed shared contracts/migrations.

## Remaining integration tests

1. Validate calibration output against the shared type; malformed, wrong-patient and stale schema profiles must be rejected.
2. Verify authenticated patient save/read and assigned-therapist read; verify all other patient/therapist reads and writes are denied by RLS.
3. Confirm camera/model errors leave no partial calibration or reference rows; retry does not duplicate persisted rows.
4. At 375/768/1024/1440 px, test focus order, canvas resize, loading/error states and reduced motion with the actual M4 exports.
5. Verify the live session still emits exactly one `SessionSummary`, camera tracks stop, retries remain idempotent, and M4 components add no raw-video network requests.

## Merge procedure

1. Developer 1 pushes and documents the reviewed M4 contracts/components on `feature/movement-engine`; Developer 2 fetches and inspects the diff, tests and README.
2. Confirm shared contract changes are coordinated and persisted schema compatibility is explicit. Do not merge undocumented or partially tested exports.
3. Merge the reviewed D1 branch into `feature/platform` with an ordinary merge, resolve only platform integration conflicts, and run the full checks and authenticated workflow tests.
4. Both developers review the integrated branch. Only the repository owner should later merge the approved feature branches into `main`; deploy after that explicit release decision.
