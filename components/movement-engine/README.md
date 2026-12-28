# Developer 1 — movement integration (Milestones 2–3)

Import the implemented component from the owned barrel:

```tsx
import { LiveExerciseSession } from "@/components/movement-engine";
import type { ExercisePrescription, SessionSummary } from "@/types/contracts";

function PatientSession({ prescription, onComplete }: {
  prescription: ExercisePrescription;
  onComplete: (summary: SessionSummary) => void;
}) {
  return <LiveExerciseSession key={prescription.id} prescription={prescription}
    onSessionComplete={onComplete}
    onFeedback={(event) => { /* optional UI/event consumer */ }}
    onError={(error) => { /* platform handles typed error */ }} />;
}
```

The host supplies a validated, clinician-approved front-view shoulder-abduction prescription and owns auth, persistence, unsaved-result recovery, and subsequent navigation. Mount a fresh component per session; do not change the prescription in-place while assessment is running. No raw video or pose sequence is persisted or sent by this component. The host receives a single structured `SessionSummary` through the existing callback when the user ends the session, reports discomfort or completes the prescribed count; it must not treat camera observations as a diagnosis or clinical safety determination. If the callback rejects/throws, the local summary remains visible (the host is responsible for save/retry and deduplication). Reference motion and twin inputs are reserved for later milestones; there is no reference comparison yet.

## Assessment semantics

- Image-space projection is aspect corrected; anatomical sides remain unmirrored. The weakest required in-frame joint confidence must be ≥0.65. Elbow monitoring requires the assessed wrist(s). A frontal span/order heuristic rejects implausible front views, but cannot reliably distinguish out-of-plane flexion, all occlusions or arbitrary camera angles. Follow the prescribed front orientation.
- Shoulder elevation is upper arm vs torso-down, elbow flexion is 0° extended, torso deviation is relative to image vertical; camera must be level. Bilateral cycles require both arms to complete the movement together; the primary angle/peak is the smaller elevation, while ROM limits use the higher angle and elbow flags use the larger flexion.
- Neutral entry/exit use separate thresholds derived from the effective target maximum (capped at 12°/18°), a 160 ms neutral dwell, a target-dependent minimum excursion (capped at 30°), a 350 ms minimum cycle and directional hysteresis. These are prototype engineering heuristics, not validated therapeutic criteria. A full excursion below target can be counted but is not target-met. A brief/partial/oscillating or interrupted candidate is discarded; on tracking loss, a camera gap >350 ms or manual pause, re-arm only from neutral. A session stops automatically at sets × repetitions; no prescribed rest period is inferred. The user may pause between sets.
- Target-met means continuous valid in-band hold for the prescribed duration, and no observed elevation above the tolerance-adjusted upper bound. Target range tolerance is bounded by the effective prescribed maximum; no automatic prescription changes. An enabled movement-limit override can tighten the hard maximum, but the hard cap is always monitored even when the optional rule is unchecked. Developer 2 should reflect this distinction in the authoring label after review.
- Torso and elbow rules use enabled flags and configured or override thresholds, recording sustained violations (120 ms) once per rule per rep, retaining the largest observed violation. Hard maximum flags immediately from the available smoothed projection; this is not a physical safety cutoff. Speed is optional, estimated over a short window only during observed raising/lowering, excludes near-stationary/target frames, and is not validated tempo measurement. Speed events use messages instead of degree-valued fields.
- `achievedTarget`, `withinPrescribedLimits` (observed hard ROM compliance) and compensation observations remain separate. `trackingQuality` is the ready fraction of received assessment frames/interruption observations (manual pause time excluded), not clinical accuracy. Feedback is deduplicated/cooldown-limited, with limit/tracking/discomfort taking priority. Discomfort stops camera and coaching immediately and reports the patient's explicit flag, with clinician contact guidance.
- `/dev/movement` uses a clearly labelled fictional configurable plan and displays the exact session JSON in memory. It is not a patient portal and does not save anything.

The platform consumes these components through the shared contracts. Therapist reference capture is persisted with its exercise and prescription. The patient workspace can use the saved reference with valid calibration to retarget relative proportions and provide phase-aligned visual guidance within prescribed limits; it does not compute a numeric similarity score. The projected 2D reference is not a calibrated AR view or clinical measurement.

## Reference capture and playback (Milestone 3)

```tsx
import { MotionRecorder, ReferenceMotionPlayer } from "@/components/movement-engine";
import type { AffectedSide, ReferenceMotion } from "@/types/contracts";

function ReferenceAuthoring({ side, onAccept }: {
  side: AffectedSide;
  onAccept: (motion: ReferenceMotion) => void;
}) {
  return <MotionRecorder exerciseType="shoulder_abduction" affectedSide={side}
    onRecordingComplete={onAccept}
    onError={(error) => { /* host surfaces typed error */ }} />;
}

// Render an already accepted, validated reference:
function ReferencePreview({ motion }: { motion: ReferenceMotion }) {
  return <ReferenceMotionPlayer motion={motion} />;
}
```

- Only front-view shoulder abduction is supported; anatomical sides and simultaneous bilateral cycles use the same confidence and projection conventions as assessment. Capture requires both hips/shoulders and the demonstrated elbow(s)/wrist(s). Camera and reference playback mirror for display only.
- Start camera, then capture. A brief observed neutral hold (160 ms, projected upper-arm elevation at most 15°) arms capture; a clear excursion (at least 30° for each selected arm concurrently) and sustained return complete it. These are engineering criteria for distinguishable reference cycles, not prescribed or validated clinical limits. A very small or interrupted attempt is discarded. Reversal/multiple-cycle recordings are rejected at validation. No treatment constraints are inferred or altered.
- Samples are at least 80 ms apart, except the final observed frame is preserved. Duration is integral milliseconds from the first retained neutral sample (0), bounded to 20 seconds and 260 frames; gaps over 350 ms are rejected, never silently collapsed. The recording keeps only reliable shoulder, hip, elbow, wrist and optional knee/ankle image landmarks. No face/hand details, depth, world estimates or pixels are retained.
- Because the shared frame shape has no camera aspect field, new references use an unmirrored 640×480 canonical letterboxed image plane (normalized [0,1], aspect preserved). This is a 2D projected pose representation; it does not provide exact depth or calibrated 3D joint locations. Future retargeting consumes this convention explicitly. Existing live `PoseFrame` coordinates are unchanged.
- `lib/motion/reference.ts` exposes pure `validateReferenceMotion(value)` for Developer 2's review/use at the save/read boundary: bounded payload, schema version, UUID, timestamp order/duration, known unique joints, confidence, front-view geometry and a single complete cycle. It returns a sanitized contract value or a clear error. The host must also verify authorization, exercise/side ownership and persistence constraints. No database/auth implementation or approval is performed by the recorder.
- The camera stops immediately on completed capture; the host receives one `ReferenceMotion` only when the therapist selects **Accept reference** after playback review. A thrown/rejected callback retains the local draft and enables retry (host must signal failures by throwing/rejecting, handle deduplication by motion ID, and own persistence). Cancel, stop or change exercise/side discards unfinished capture. Playback validates input, is pose-only, user-triggered, offers seek/pause/restart and 0.5×/1×/1.5×/2×. Interpolation uses jointly present reliable points, minimum confidence and bounded gaps; absent optional points are not synthesized.
- `/dev/movement/reference` is an isolated capture test route. It also offers a clearly labeled synthetic playback fixture that never emits an accepted reference. Real capture acceptance displays the exact in-memory JSON; no local storage or transmission of pose/video data occurs in this demo.

**Integration pending:** Developer 2 can connect the reference callback to the therapist's authoring/review and save service after branch review. No contract or package changes. Clinical approval, persistent storage, patient overlay and twin retargeting are separate.
