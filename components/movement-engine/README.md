# Developer 1 — live abduction integration (Milestone 2)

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

**Integration pending:** Developer 2 can use this component once branches are reviewed/integrated, with existing shared types unchanged. Reference capture and the digital twin remain deferred.
