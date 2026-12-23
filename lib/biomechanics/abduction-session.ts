import { exerciseConstraintsSchema, type CompensationEvent, type ExercisePrescription, type FeedbackEvent,
  type MovementMetrics, type MovementPhase, type PoseFrame, type RepetitionResult, type SessionSummary,
  type TrackingAssessment } from "@/types/contracts";
import { assessedSides, observeAbduction, ruleEnabled, type ArmAngles } from "./abduction";

const MAX_FRAME_GAP_MS = 350;
const NEUTRAL_DWELL_MS = 160;
const MIN_CYCLE_MS = 350;
const DIRECTION_HYSTERESIS = 4;
const COMPENSATION_DWELL_MS = 120;
const FEEDBACK_COOLDOWN_MS = 2000;
const ANGLE_EPSILON = 1e-6;
type RuleKey = CompensationEvent["rule"];

export interface AssessmentSnapshot {
  metrics: MovementMetrics;
  sideAngles: ArmAngles;
  completed: number;
  targetMet: number;
  holdMs: number;
  feedback: FeedbackEvent;
  dosageComplete: boolean;
}
interface Candidate {
  startedAtMs: number;
  peak: number;
  highest: number;
  heldTarget: boolean;
  holdSince?: number;
  holdMs: number;
  withinLimits: boolean;
  compensations: Map<RuleKey, CompensationEvent>;
  violationSince: Map<RuleKey, number>;
  lowestAfterPeak: number;
  reversed: boolean;
}
const WAITING: TrackingAssessment = { status: "lost", confidence: 0, missingLandmarks: [], message: "Waiting for camera tracking." };

export function validateAbductionPrescription(prescription: ExercisePrescription): string | null {
  if (prescription.exerciseType !== "shoulder_abduction" || prescription.cameraView !== "front") return "Only front-view shoulder abduction is supported.";
  if (!["left", "right", "bilateral"].includes(prescription.affectedSide)) return "The prescribed anatomical side is invalid.";
  const parsed = exerciseConstraintsSchema.safeParse(prescription.constraints);
  if (!parsed.success) return "The prescribed movement constraints are invalid.";
  const c = parsed.data;
  if (c.targetMaxDegrees < 10) return "This prototype cannot distinguish target ranges below 10° from small tracking changes. Ask the physiotherapist to review the plan.";
  if (c.minSpeedDegreesPerSecond !== undefined && c.maxSpeedDegreesPerSecond !== undefined && c.minSpeedDegreesPerSecond > c.maxSpeedDegreesPerSecond) return "The prescribed speed range is invalid.";
  if (new Set(c.rules.map((r) => r.key)).size !== c.rules.length) return "The prescription contains duplicate movement rules.";
  const limit = Math.min(c.prescribedMaxDegrees, c.rules.find((r) => r.key === "movement_limit" && r.enabled)?.thresholdDegrees ?? c.prescribedMaxDegrees);
  const observableMax = Math.min(c.targetMaxDegrees, limit);
  if (observableMax < 10 || limit < Math.max(Math.min(18, observableMax * 0.4) + 1, c.targetMinDegrees - c.targetToleranceDegrees)) return "The configured movement limit leaves no observable target range.";
  return null;
}

/** Stateful, deterministic inference consumer. Stores only events/results, never image pixels or pose sequences. */
export class AbductionSession {
  private phase: MovementPhase = "rest";
  private candidate: Candidate | undefined;
  private neutralSince: number | undefined;
  private armed = false;
  private lastTimestamp: number | undefined;
  private lastFrame: number | undefined;
  private velocitySamples: Array<{ time: number; angle: number; angles: ArmAngles }> = [];
  private repetitions: RepetitionResult[] = [];
  private feedbackEvents: FeedbackEvent[] = [];
  private feedbackTimes = new Map<string, number>();
  private observedFrames = 0;
  private readyFrames = 0;
  private ended: SessionSummary | undefined;
  private feedback: FeedbackEvent = { kind: "tracking", priority: "normal", message: "Waiting for camera tracking.", timestampMs: 0 };
  private state: AssessmentSnapshot;
  private readonly constraints: ExercisePrescription["constraints"];
  private readonly restEntry: number;
  private readonly restExit: number;
  private readonly minExcursion: number;
  private readonly lowerTarget: number;
  private readonly upperTarget: number;
  private readonly limit: number;
  private readonly goal: number;

  constructor(
    private readonly prescription: ExercisePrescription,
    private readonly id: string,
    private readonly startedAt: string,
    private readonly onFeedback?: (event: FeedbackEvent) => void,
  ) {
    const error = validateAbductionPrescription(prescription);
    if (error) throw new Error(error);
    this.constraints = prescription.constraints;
    const c = this.constraints;
    const limitRule = c.rules.find((r) => r.key === "movement_limit" && r.enabled);
    // A rule can tighten but never disable/loosen the explicitly prescribed hard maximum.
    this.limit = Math.min(c.prescribedMaxDegrees, limitRule?.thresholdDegrees ?? c.prescribedMaxDegrees);
    const observableMax = Math.min(c.targetMaxDegrees, this.limit);
    this.restEntry = Math.min(12, observableMax * 0.2);
    this.restExit = Math.min(18, observableMax * 0.4);
    this.minExcursion = Math.min(30, Math.max(this.restExit + 2, observableMax * 0.6));
    this.lowerTarget = Math.max(this.restExit + 1, c.targetMinDegrees - c.targetToleranceDegrees);
    this.upperTarget = Math.min(c.targetMaxDegrees + c.targetToleranceDegrees, this.limit);
    this.goal = c.repetitions * c.sets;
    this.state = this.snapshot(WAITING, {});
  }

  get current(): AssessmentSnapshot { return this.state; }

  private snapshot(tracking: TrackingAssessment, angles: ArmAngles,
    metrics: Partial<MovementMetrics> = {}, holdMs = 0): AssessmentSnapshot {
    return { metrics: { phase: this.phase, tracking, ...metrics }, sideAngles: angles,
      completed: this.repetitions.length, targetMet: this.repetitions.filter((r) => r.achievedTarget).length,
      holdMs, feedback: this.feedback, dosageComplete: this.repetitions.length >= this.goal };
  }

  private emit(kind: FeedbackEvent["kind"], priority: FeedbackEvent["priority"], message: string, timestampMs: number): void {
    if (this.feedback.message === message && this.feedback.kind === kind && this.feedbackEvents.length) return;
    const event: FeedbackEvent = { kind, priority, message, timestampMs };
    this.feedback = event; // Current UI message always reflects the current frame, even when logging is cooled down.
    const key = `${kind}:${message}`;
    if (kind !== "discomfort" && timestampMs - (this.feedbackTimes.get(key) ?? -Infinity) < FEEDBACK_COOLDOWN_MS) return;
    this.feedbackTimes.set(key, timestampMs);
    this.feedbackEvents.push(event);
    // A host callback must not interrupt the assessment or prevent a stop.
    try { this.onFeedback?.(event); } catch { /* host owns callback error handling */ }
  }

  private resetCandidate(): void {
    this.phase = "rest";
    this.neutralSince = undefined;
    this.armed = false;
    this.candidate = undefined;
    this.velocitySamples = [];
  }

  private unavailable(tracking: TrackingAssessment, timestampMs: number, countTracking: boolean): AssessmentSnapshot {
    const interrupted = !!this.candidate;
    this.resetCandidate();
    this.lastFrame = undefined;
    if (countTracking) this.observedFrames++;
    const message = tracking.message ?? "Assessment paused. Return to the starting position when tracking is ready.";
    this.emit("tracking", "high", interrupted ? message + " The interrupted repetition was discarded." : message, timestampMs);
    return this.state = this.snapshot(tracking, {});
  }

  /** Explicit stream interruption or manual pause. Never carry an unfinished rep through a gap. */
  pause(timestampMs: number, message = "Assessment paused. Return to the starting position before resuming.", manual = true): AssessmentSnapshot {
    if (this.ended || this.state.dosageComplete) return this.state;
    const time = Math.max(this.lastTimestamp ?? 0, Number.isFinite(timestampMs) ? timestampMs : 0);
    this.lastTimestamp = time;
    return this.unavailable({ status: "lost", confidence: 0, missingLandmarks: [], message }, time, !manual);
  }

  ingest(frame: PoseFrame, width: number, height: number): AssessmentSnapshot {
    if (this.ended || this.state.dosageComplete) return this.state;
    const time = frame.timestampMs;
    if (!Number.isFinite(time) || time < 0 || (this.lastTimestamp !== undefined && time <= this.lastTimestamp)) return this.state;
    this.lastTimestamp = time;
    if (this.lastFrame !== undefined && time - this.lastFrame > MAX_FRAME_GAP_MS) {
      return this.unavailable({ status: "lost", confidence: 0, missingLandmarks: [], message: "Assessment paused. Camera frames were interrupted." }, time, true);
    }
    this.lastFrame = time;
    const observed = observeAbduction(frame, this.prescription.affectedSide, this.constraints, width, height);
    if (observed.tracking.status !== "ready") return this.unavailable(observed.tracking, time, true);
    this.observedFrames++;
    this.readyFrames++;
    const arms = assessedSides(this.prescription.affectedSide).map((side) => observed.angles[side]!);
    const primary = Math.min(...arms);
    const highest = Math.max(...arms);
    const elbowValues = Object.values(observed.elbowAngles);
    const elbow = elbowValues.length ? Math.max(...elbowValues) : undefined;
    const torso = observed.torsoDeviationDegrees!;
    this.velocitySamples.push({ time, angle: primary, angles: observed.angles });
    this.velocitySamples = this.velocitySamples.filter((s) => time - s.time <= 300);
    const previous = this.velocitySamples[0];
    const interval = time - previous.time;
    const velocity = interval >= 120 ? (primary - previous.angle) * 1000 / interval : undefined;

    const isNeutral = highest <= this.restEntry + ANGLE_EPSILON;
    const inBand = primary >= this.lowerTarget - ANGLE_EPSILON && highest <= this.upperTarget + ANGLE_EPSILON;
    let completed: RepetitionResult | undefined;
    if (!this.candidate) {
      if (isNeutral) {
        this.neutralSince ??= time;
        if (time - this.neutralSince >= NEUTRAL_DWELL_MS) this.armed = true;
      } else if (highest >= this.restExit - ANGLE_EPSILON && this.armed) {
        this.candidate = { startedAtMs: time, peak: primary, highest, heldTarget: false, holdMs: 0,
          withinLimits: true, compensations: new Map(), violationSince: new Map(), lowestAfterPeak: primary, reversed: false };
        this.phase = "raising";
        this.neutralSince = undefined;
        this.armed = false;
      } else if (!this.armed) this.neutralSince = undefined;
    }

    const c = this.candidate;
    let violation: CompensationEvent | undefined;
    const hardExceeded = highest > this.limit + ANGLE_EPSILON;
    if (c) {
      c.peak = Math.max(c.peak, primary);
      c.highest = Math.max(c.highest, highest);
      if (hardExceeded) c.withinLimits = false;
      if (this.phase === "raising" && primary >= this.lowerTarget) this.phase = "target";
      if ((this.phase === "raising" || this.phase === "target") && c.peak - primary >= DIRECTION_HYSTERESIS) {
        this.phase = "lowering";
        c.lowestAfterPeak = primary;
      }
      if (this.phase === "lowering") {
        c.lowestAfterPeak = Math.min(c.lowestAfterPeak, primary);
        if (primary - c.lowestAfterPeak > DIRECTION_HYSTERESIS * 2) c.reversed = true;
      }
      if (inBand && this.phase !== "lowering") {
        c.holdSince ??= time;
        c.holdMs = time - c.holdSince;
        if (c.holdMs >= this.constraints.holdDurationMs) c.heldTarget = true;
      } else { c.holdSince = undefined; c.holdMs = 0; }

      const candidates: Array<{ rule: RuleKey; observed?: number; threshold?: number; message: string; active: boolean }> = [];
      const threshold = (key: RuleKey, fallback: number) =>
        this.constraints.rules.find((r) => r.key === key && r.enabled)?.thresholdDegrees ?? fallback;
      const torsoLimit = threshold("torso_deviation", this.constraints.maxTorsoDeviationDegrees);
      const elbowLimit = threshold("elbow_flexion", this.constraints.maxElbowFlexionDegrees);
      candidates.push({ rule: "movement_limit", observed: highest, threshold: this.limit, active: hardExceeded, message: "Observed angle exceeds the prescribed maximum. Stop this repetition and follow your physiotherapist's instructions." });
      candidates.push({ rule: "torso_deviation", observed: torso, threshold: torsoLimit, active: ruleEnabled(this.constraints, "torso_deviation") && torso > torsoLimit + ANGLE_EPSILON, message: "Torso deviation exceeds the configured limit." });
      candidates.push({ rule: "elbow_flexion", observed: elbow, threshold: elbowLimit, active: ruleEnabled(this.constraints, "elbow_flexion") && elbow !== undefined && elbow > elbowLimit + ANGLE_EPSILON, message: "Elbow flexion exceeds the configured limit." });
      const speeds = interval >= 120 ? assessedSides(this.prescription.affectedSide).map((arm) =>
        Math.abs((observed.angles[arm]! - previous.angles[arm]!) * 1000 / interval)).filter((speed) => speed >= 3) : [];
      const checkingSpeed = ruleEnabled(this.constraints, "movement_speed") && (this.phase === "raising" || this.phase === "lowering") &&
        !isNeutral && !inBand && time - c.startedAtMs >= 200;
      const fast = checkingSpeed && this.constraints.maxSpeedDegreesPerSecond !== undefined && speeds.some((speed) => speed > this.constraints.maxSpeedDegreesPerSecond!);
      const slow = checkingSpeed && this.constraints.minSpeedDegreesPerSecond !== undefined && speeds.some((speed) => speed < this.constraints.minSpeedDegreesPerSecond!);
      candidates.push({ rule: "movement_speed", active: fast || slow, message: fast ? "Observed movement speed exceeds the configured tempo." : "Observed movement speed is below the configured tempo." });
      for (const item of candidates) {
        if (!item.active) { c.violationSince.delete(item.rule); continue; }
        if (!c.violationSince.has(item.rule)) c.violationSince.set(item.rule, time);
        if (item.rule !== "movement_limit" && time - c.violationSince.get(item.rule)! < COMPENSATION_DWELL_MS) continue;
        const event: CompensationEvent = { rule: item.rule, timestampMs: time, message: item.message,
          ...(item.observed !== undefined ? { observedDegrees: item.observed } : {}),
          ...(item.threshold !== undefined ? { thresholdDegrees: item.threshold } : {}) };
        const old = c.compensations.get(item.rule);
        if (!old || (event.observedDegrees ?? 0) > (old.observedDegrees ?? 0)) c.compensations.set(item.rule, event);
        violation ??= event;
      }

      if (isNeutral) {
        this.neutralSince ??= time;
        if (time - this.neutralSince >= NEUTRAL_DWELL_MS) {
          if (this.phase === "lowering" && c.peak >= this.minExcursion - ANGLE_EPSILON && time - c.startedAtMs >= MIN_CYCLE_MS && !c.reversed) {
            completed = { index: this.repetitions.length + 1, startedAtMs: c.startedAtMs, completedAtMs: time,
              peakAngleDegrees: c.peak, achievedTarget: c.heldTarget && c.highest <= this.upperTarget + ANGLE_EPSILON,
              withinPrescribedLimits: c.withinLimits, compensations: [...c.compensations.values()],
              durationMs: time - c.startedAtMs };
            this.repetitions.push(completed);
          }
          this.resetCandidate();
          this.neutralSince = time;
          this.armed = true;
        }
      } else this.neutralSince = undefined;
    }

    if (hardExceeded) this.emit("limit", "high", "Observed angle exceeds the prescribed maximum. Stop this repetition and follow your physiotherapist's instructions.", time);
    else if (violation) this.emit("guidance", "normal", violation.message, time);
    else if (completed && this.repetitions.length >= this.goal) this.emit("guidance", "normal", "Prescribed repetition count reached. Session ended.", time);
    else if (completed) this.emit("guidance", "low", completed.achievedTarget ? "Repetition completed. Target hold recorded." : "Repetition completed. Target criteria not met.", time);
    else if (!this.armed && !this.candidate) this.emit("guidance", "low", "Return to the starting position and hold still briefly.", time);
    else if (!this.candidate) this.emit("guidance", "low", "Starting position detected. Follow your prescribed movement.", time);
    else if (this.phase === "target" && inBand) this.emit("guidance", "low", c?.heldTarget ? "Target hold recorded." : "Within the target range. Prescribed hold in progress.", time);
    else if (this.phase === "lowering") this.emit("guidance", "low", "Lower with control toward the starting position.", time);
    else this.emit("guidance", "low", "Movement in progress. Follow your prescribed range.", time);
    return this.state = this.snapshot(observed.tracking, observed.angles, {
      primaryAngleDegrees: primary, torsoDeviationDegrees: torso,
      elbowFlexionDegrees: elbow, angularVelocityDegreesPerSecond: velocity,
    }, c?.holdMs ?? 0);
  }

  finish(endedAt: string, timestampMs: number, stoppedByPatient: boolean, reportedDiscomfort = false): SessionSummary {
    if (this.ended) return this.ended;
    const time = Math.max(this.lastTimestamp ?? 0, Number.isFinite(timestampMs) ? timestampMs : 0);
    this.resetCandidate();
    if (reportedDiscomfort) this.emit("discomfort", "high", "Session stopped. Contact your physiotherapist about the discomfort before continuing.", time);
    this.state = this.snapshot({ status: "lost", confidence: 0, missingLandmarks: [], message: "Session ended." }, {});
    this.ended = {
      id: this.id, prescriptionId: this.prescription.id, patientId: this.prescription.patientId,
      startedAt: this.startedAt, endedAt,
      completedRepetitions: this.repetitions.length, targetMetRepetitions: this.repetitions.filter((r) => r.achievedTarget).length,
      repetitions: [...this.repetitions], feedbackEvents: [...this.feedbackEvents],
      trackingQuality: this.observedFrames ? this.readyFrames / this.observedFrames : 0,
      stoppedByPatient: stoppedByPatient || reportedDiscomfort, reportedDiscomfort,
    };
    return this.ended;
  }
}
