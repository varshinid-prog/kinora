import { describe, expect, it, vi } from "vitest";
import type { AffectedSide, ExerciseConstraints, ExercisePrescription, Landmark, PoseFrame } from "@/types/contracts";
import { observeAbduction } from "@/lib/biomechanics/abduction";
import { AbductionSession, validateAbductionPrescription } from "@/lib/biomechanics/abduction-session";

const baseConstraints: ExerciseConstraints = {
  targetMinDegrees: 60, targetMaxDegrees: 90, targetToleranceDegrees: 5,
  prescribedMaxDegrees: 110, maxTorsoDeviationDegrees: 10, maxElbowFlexionDegrees: 20,
  repetitions: 3, sets: 1, holdDurationMs: 500,
  rules: [{ key: "torso_deviation", enabled: true }, { key: "elbow_flexion", enabled: true },
    { key: "movement_limit", enabled: true }, { key: "movement_speed", enabled: false }],
};
function prescription(side: AffectedSide = "left", changes: Partial<ExerciseConstraints> = {}): ExercisePrescription {
  return { id: "synthetic-plan", patientId: "synthetic-patient", approvedBy: "synthetic-therapist",
    approvedAt: "2026-01-01T00:00:00.000Z", exerciseType: "shoulder_abduction", affectedSide: side,
    cameraView: "front", constraints: { ...baseConstraints, ...changes } };
}

type Input = number | { left: number; right?: number; lean?: number; flexion?: number; omit?: string; confidence?: number; mirrored?: boolean; narrow?: boolean };
function pose(input: Input, timestampMs: number): PoseFrame {
  const options = typeof input === "number" ? { left: input } : input;
  const rad = (a: number) => a * Math.PI / 180;
  const lean = rad(options.lean ?? 0);
  const down = { x: Math.sin(lean), y: Math.cos(lean) };
  const across = { x: Math.cos(lean), y: -Math.sin(lean) };
  const center = { x: 320, y: 170 };
  const landmarks: Landmark[] = [];
  function add(name: string, x: number, y: number) {
    if (name === options.omit) return;
    landmarks.push({ name, x: x / 640, y: y / 480, visibility: options.confidence ?? 0.98, presence: 0.99 });
  }
  for (const arm of ["left", "right"] as const) {
    const sign = arm === "left" ? 1 : -1;
    const angle = rad(arm === "left" ? options.left : options.right ?? 0);
    const flex = rad(options.flexion ?? 0);
    const span = options.narrow ? 7 : 50;
    const sx = center.x + across.x * span * sign, sy = center.y + across.y * span * sign;
    const ex = sx + 75 * (down.x * Math.cos(angle) + across.x * Math.sin(angle) * sign);
    const ey = sy + 75 * (down.y * Math.cos(angle) + across.y * Math.sin(angle) * sign);
    const wx = ex + 60 * (down.x * Math.cos(angle + flex) + across.x * Math.sin(angle + flex) * sign);
    const wy = ey + 60 * (down.y * Math.cos(angle + flex) + across.y * Math.sin(angle + flex) * sign);
    add(`${arm}_shoulder`, sx, sy);
    add(`${arm}_hip`, center.x + 150 * down.x + across.x * span * sign, center.y + 150 * down.y + across.y * span * sign);
    add(`${arm}_elbow`, ex, ey);
    add(`${arm}_wrist`, wx, wy);
  }
  return { timestampMs, imageLandmarks: landmarks, mirroredForDisplay: options.mirrored ?? true };
}

function harness(p = prescription()) {
  const onFeedback = vi.fn();
  const engine = new AbductionSession(p, "synthetic-session", "2026-01-01T00:00:00.000Z", onFeedback);
  let time = -100;
  const feed = (...inputs: Input[]) => inputs.map((input) => engine.ingest(pose(input, time += 100), 640, 480));
  const finish = (discomfort = false) => engine.finish("2026-01-01T00:00:10.000Z", time + 100, true, discomfort);
  return { engine, feed, finish, onFeedback, get time() { return time; } };
}
const neutral = [0, 0, 0];
const raised = [20, 40, 60, 75, 75, 75, 75, 75, 75];
const lowered = [60, 40, 20, 7, 0, 0];

describe("guided abduction projection", () => {
  it("keeps anatomical side independent of display mirror, and elbow extension is zero", () => {
    for (const mirrored of [true, false]) {
      const o = observeAbduction(pose({ left: 70, right: 30, mirrored }, 0), "bilateral", baseConstraints, 640, 480);
      expect(o.tracking.status).toBe("ready");
      expect(o.angles.left).toBeCloseTo(70);
      expect(o.angles.right).toBeCloseTo(30);
      expect(o.elbowAngles.left).toBeCloseTo(0);
    }
  });
  it("estimates torso-relative shoulder elevation and elbow flexion", () => {
    const o = observeAbduction(pose({ left: 70, lean: 18, flexion: 35 }, 0), "left", baseConstraints, 640, 480);
    expect(o.angles.left).toBeCloseTo(70);
    expect(o.torsoDeviationDegrees).toBeCloseTo(18);
    expect(o.elbowAngles.left).toBeCloseTo(35);
  });
  it("requires the prescribed arm's wrist only when its elbow rule is enabled", () => {
    const frame = pose({ left: 70, omit: "left_wrist" }, 0);
    expect(observeAbduction(frame, "left", baseConstraints, 640, 480).tracking.status).toBe("limited");
    expect(observeAbduction(frame, "right", baseConstraints, 640, 480).tracking.status).toBe("ready");
    expect(observeAbduction(frame, "left", { ...baseConstraints, rules: [] }, 640, 480).tracking.status).toBe("ready");
  });
  it("abstains on low confidence, narrow frontal projection, crossed arm and invalid geometry", () => {
    expect(observeAbduction(pose({ left: 70, confidence: 0.2 }, 0), "left", baseConstraints, 640, 480).tracking.status).toBe("lost");
    expect(observeAbduction(pose({ left: 70, narrow: true }, 0), "left", baseConstraints, 640, 480).tracking.status).toBe("limited");
    expect(observeAbduction(pose(-70, 0), "left", baseConstraints, 640, 480).tracking.status).toBe("limited");
    expect(observeAbduction(pose(70, 0), "left", baseConstraints, 0, 480).tracking.status).toBe("limited");
    const frame = pose(70, 0);
    const elbow = frame.imageLandmarks.find((p) => p.name === "left_elbow")!;
    Object.assign(elbow, frame.imageLandmarks.find((p) => p.name === "left_shoulder")!, { name: "left_elbow" });
    expect(observeAbduction(frame, "left", baseConstraints, 640, 480).tracking.status).toBe("limited");
  });
});

describe("abduction repetition assessment", () => {
  it("walks through rest, raising, target, lowering, rest and counts only once", () => {
    const h = harness();
    const sequence = h.feed(...neutral, ...raised, ...lowered, 0, 0, 2);
    expect(sequence.map((s) => s.metrics.phase)).toEqual(expect.arrayContaining(["rest", "raising", "target", "lowering"]));
    expect(h.engine.current.completed).toBe(1);
    expect(h.engine.current.metrics.phase).toBe("rest");
    const result = h.finish();
    expect(result.repetitions[0]).toMatchObject({ index: 1, achievedTarget: true, withinPrescribedLimits: true, compensations: [] });
    expect(result.repetitions[0].peakAngleDegrees).toBeCloseTo(75);
    expect(result.targetMetRepetitions).toBe(1);
    expect(result.trackingQuality).toBe(1);
  });

  it("counts a complete lower-range cycle separately from target attainment, rejects tiny cycles", () => {
    const h = harness();
    h.feed(...neutral, 19, 23, 20, 8, 0, 0, 0);
    expect(h.engine.current.completed).toBe(0);
    h.feed(20, 35, 40, 33, 20, 8, 0, 0);
    expect(h.engine.current.completed).toBe(1);
    expect(h.finish().repetitions[0].achievedTarget).toBe(false);
  });

  it("requires a continuous hold and marks overshoot outside target tolerance separately", () => {
    const short = harness();
    short.feed(...neutral, 20, 45, 65, 70, 65, ...lowered);
    expect(short.finish().targetMetRepetitions).toBe(0);
    const overshoot = harness();
    overshoot.feed(...neutral, ...raised, 98, 90, ...lowered);
    const result = overshoot.finish().repetitions[0];
    expect(result.achievedTarget).toBe(false);
    expect(result.withinPrescribedLimits).toBe(true);
  });

  it("rejects an initial raised arm, a stopped partial cycle, and a reversal during lowering", () => {
    const h = harness();
    h.feed(75, 75, 60, 35, 10, 0, 0, 0);
    expect(h.engine.current.completed).toBe(0);
    h.feed(20, 50, 75, 60, 40, 70, 60, 40, 20, 5, 0, 0);
    expect(h.engine.current.completed).toBe(0);
    h.feed(20, 50, 75);
    expect(h.finish().completedRepetitions).toBe(0);
  });

  it("discards interrupted repetitions and requires a new neutral start after lost tracking", () => {
    const h = harness();
    h.feed(...neutral, 20, 40, 65);
    const lost = h.feed({ left: 70, omit: "left_wrist" }).at(-1)!;
    expect(lost.metrics.tracking.status).toBe("limited");
    expect(lost.metrics.primaryAngleDegrees).toBeUndefined();
    expect(lost.feedback.message).toContain("discarded");
    h.feed(...raised, ...lowered);
    expect(h.engine.current.completed).toBe(0);
    h.feed(...raised, ...lowered);
    expect(h.engine.current.completed).toBe(1);
    expect(h.finish().trackingQuality).toBeLessThan(1);
  });

  it("does not carry a candidate through a time gap or manual pause", () => {
    const h = harness();
    h.feed(...neutral, 20, 45, 60);
    const gap = h.engine.ingest(pose(75, h.time + 700), 640, 480);
    expect(gap.metrics.tracking.status).toBe("lost");
    expect(gap.feedback.message).toContain("discarded");
    const p = harness();
    p.feed(...neutral, 20, 45, 60);
    expect(p.engine.pause(p.time + 50).feedback.message).toContain("discarded");
    p.feed(...raised, ...lowered);
    expect(p.finish().completedRepetitions).toBe(0);
  });

  it("records torso, elbow and hard maximum excursions, without conflating flags with completion", () => {
    const h = harness();
    h.feed(...neutral, 20, 40, ...[65, 75, 85, 100, 120, 100, 85, 65, 40].map((left) => ({ left, lean: 15, flexion: 30 })), 20, 7, 0, 0);
    const result = h.finish().repetitions[0];
    expect(result).toBeDefined();
    expect(result.withinPrescribedLimits).toBe(false);
    expect(result.achievedTarget).toBe(false);
    expect(result.compensations.map((event) => event.rule)).toEqual(expect.arrayContaining(["torso_deviation", "elbow_flexion", "movement_limit"]));
    expect(result.compensations.filter((e) => e.rule === "movement_limit")).toHaveLength(1);
  });

  it("honors disabled compensation rules while retaining the hard prescribed maximum", () => {
    const h = harness(prescription("left", { rules: [] }));
    h.feed(...neutral, 20, 40, ...[65, 80, 120, 100, 60, 40].map((left) => ({ left, lean: 15, flexion: 30 })), 20, 7, 0, 0);
    const result = h.finish().repetitions[0];
    expect(result.withinPrescribedLimits).toBe(false);
    expect(result.compensations.map((e) => e.rule)).toEqual(["movement_limit"]);
  });

  it("uses configured override thresholds and sustained compensation, not isolated jitter", () => {
    const p = prescription("left", { rules: [{ key: "torso_deviation", enabled: true, thresholdDegrees: 14 }] });
    const h = harness(p);
    h.feed(...neutral, 20, 40, { left: 65, lean: 18 }, 75, 75, 75, 75, 75, 75, ...lowered);
    expect(h.finish().repetitions[0].compensations).toEqual([]);
    const sustained = harness(p);
    sustained.feed(...neutral, 20, 40, ...Array.from({ length: 6 }, () => ({ left: 75, lean: 18 })), ...lowered);
    expect(sustained.finish().repetitions[0].compensations[0]).toMatchObject({ rule: "torso_deviation", thresholdDegrees: 14 });
  });

  it("evaluates configured movement speed during sustained raising/lowering", () => {
    const h = harness(prescription("left", { targetMinDegrees: 85, targetMaxDegrees: 100, maxSpeedDegreesPerSecond: 50,
      rules: [{ key: "movement_speed", enabled: true }] }));
    h.feed(...neutral, 20, 30, 40, 50, 60, 70, 80, 90, 90, 90, 90, 90, 90, 70, 55, 40, 25, 5, 0, 0);
    expect(h.finish().repetitions[0].compensations.some((event) => event.rule === "movement_speed")).toBe(true);
  });

  it("handles a stricter movement limit without requiring impossible excursion", () => {
    const h = harness(prescription("left", { targetMinDegrees: 10,
      rules: [{ key: "movement_limit", enabled: true, thresholdDegrees: 25 }], holdDurationMs: 0 }));
    h.feed(...neutral, 12, 20, 20, 15, 5, 0, 0);
    const rep = h.finish().repetitions[0];
    expect(rep).toMatchObject({ achievedTarget: true, withinPrescribedLimits: true });
  });

  it("supports right-only and bilateral simultaneous cycles without counting one arm twice", () => {
    const right = harness(prescription("right"));
    right.feed(...[...neutral, ...raised, ...lowered].map((angle) => ({ left: 0, right: angle })));
    expect(right.finish().targetMetRepetitions).toBe(1);
    const both = harness(prescription("bilateral"));
    both.feed(...neutral, ...raised, ...lowered);
    expect(both.engine.current.completed).toBe(0);
    both.feed(...[...neutral, ...raised, ...lowered].map((angle) => ({ left: angle, right: angle })));
    expect(both.finish().targetMetRepetitions).toBe(1);
  });

  it("caps dosage at sets times repetitions and returns one immutable completed summary", () => {
    const h = harness(prescription("left", { repetitions: 1, sets: 2 }));
    h.feed(...neutral, ...raised, ...lowered, ...neutral, ...raised, ...lowered);
    expect(h.engine.current.dosageComplete).toBe(true);
    h.feed(...neutral, ...raised, ...lowered);
    const summary = h.engine.finish("2026-01-01T00:00:10.000Z", h.time + 100, false);
    expect(summary.completedRepetitions).toBe(2);
    expect(summary.stoppedByPatient).toBe(false);
    expect(h.finish(true)).toBe(summary);
  });

  it("prioritizes discomfort and emits no subsequent coaching", () => {
    const h = harness();
    h.feed(...neutral, 20, 45);
    const summary = h.finish(true);
    expect(summary.reportedDiscomfort).toBe(true);
    expect(summary.stoppedByPatient).toBe(true);
    expect(summary.completedRepetitions).toBe(0);
    expect(summary.feedbackEvents.at(-1)?.kind).toBe("discomfort");
    const count = h.onFeedback.mock.calls.length;
    h.feed(...neutral, ...raised, ...lowered);
    expect(h.onFeedback).toHaveBeenCalledTimes(count);
  });

  it("still stops and records discomfort if a host feedback callback throws", () => {
    const engine = new AbductionSession(prescription(), "session", "2026-01-01T00:00:00.000Z", () => { throw new Error("host unavailable"); });
    expect(() => engine.ingest(pose(0, 0), 640, 480)).not.toThrow();
    expect(engine.finish("2026-01-01T00:00:01.000Z", 1000, true, true).reportedDiscomfort).toBe(true);
  });

  it("does not count duplicate/non-monotonic frame timestamps", () => {
    const h = harness();
    h.feed(...neutral, 20, 40, 65);
    const before = h.engine.current;
    expect(h.engine.ingest(pose(0, h.time), 640, 480)).toBe(before);
    expect(h.engine.ingest(pose(0, h.time - 1), 640, 480)).toBe(before);
  });

  it("rejects unsupported exercise or inconsistent prescription before camera assessment", () => {
    expect(validateAbductionPrescription({ ...prescription(), cameraView: "side" })).not.toBeNull();
    expect(validateAbductionPrescription(prescription("left", { prescribedMaxDegrees: 30 }))).not.toBeNull();
    expect(validateAbductionPrescription(prescription("left", { minSpeedDegreesPerSecond: 90, maxSpeedDegreesPerSecond: 20 }))).not.toBeNull();
  });
});
