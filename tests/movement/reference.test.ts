import { describe, expect, it } from "vitest";
import type { AffectedSide, ReferenceMotion } from "@/types/contracts";
import { ReferenceRecorder } from "@/lib/motion/recorder";
import { interpolateReference, referenceSample, validateReferenceMotion, MAX_REFERENCE_FRAMES } from "@/lib/motion/reference";
import { makeSyntheticReference, syntheticReferencePose, SYNTHETIC_REFERENCE_ANGLES } from "@/lib/motion/synthetic-demo";

const id = "f87bf485-619e-4895-b01a-d25ffabfce65";
const date = "2026-01-01T00:00:00.000Z";
function harness(side: AffectedSide = "left") {
  const recorder = new ReferenceRecorder(side, id, date);
  let time = 1000;
  const feed = (...angles: number[]) => angles.map((angle) => recorder.push(syntheticReferencePose(
    side === "right" ? 0 : angle, side === "left" ? 0 : angle, time += 100), 640, 480));
  return { recorder, feed, get time() { return time; }, moveTime(ms: number) { time += ms; } };
}

describe("reference recording", () => {
  it.each(["left", "right", "bilateral"] as const)("captures and validates a single %s cycle", (side) => {
    const h = harness(side);
    const states = h.feed(...SYNTHETIC_REFERENCE_ANGLES);
    const result = h.recorder.current.motion!;
    expect(states.map((s) => s.stage)).toEqual(expect.arrayContaining(["waiting", "armed", "capturing", "complete"]));
    expect(result.affectedSide).toBe(side);
    expect(result.frames[0].timestampMs).toBe(0);
    expect(result.frames.at(-1)?.timestampMs).toBe(result.durationMs);
    expect(result.durationMs).toBeGreaterThan(350);
    expect(validateReferenceMotion(result).ok).toBe(true);
    expect(h.feed(...SYNTHETIC_REFERENCE_ANGLES).at(-1)?.motion).toBe(result);
  });
  it("does not accept a raised starting pose or a partial cycle", () => {
    const h = harness();
    h.feed(70, 70, 50, 30, 0, 0, 0, 0);
    expect(h.recorder.current.stage).toBe("armed");
    h.feed(20, 23, 14, 0, 0, 0, 0);
    expect(h.recorder.current.motion).toBeUndefined();
    expect(h.recorder.current.message).toContain("Incomplete");
  });
  it("discards an interrupted capture and recovers only from neutral", () => {
    const h = harness();
    h.feed(0, 0, 0, 0, 20, 60);
    const frame = syntheticReferencePose(70, 0, h.time + 50);
    frame.imageLandmarks = frame.imageLandmarks.filter((p) => p.name !== "left_wrist");
    const loss = h.recorder.push(frame, 640, 480);
    expect(loss.stage).toBe("waiting");
    expect(loss.samples).toBe(0);
    h.feed(75, 75, 60, 40, 0, 0, 0);
    expect(h.recorder.current.motion).toBeUndefined();
    h.feed(...SYNTHETIC_REFERENCE_ANGLES);
    expect(h.recorder.current.stage).toBe("complete");
  });
  it("discards long gaps, ignores duplicate/backward timestamps, and supports explicit interruption", () => {
    const h = harness(); h.feed(0, 0, 0, 0, 20, 45);
    const previous = h.recorder.current;
    expect(h.recorder.push(syntheticReferencePose(60, 0, h.time), 640, 480)).toBe(previous);
    expect(h.recorder.push(syntheticReferencePose(60, 0, h.time - 1), 640, 480)).toBe(previous);
    h.moveTime(500); h.feed(60);
    expect(h.recorder.current.stage).toBe("waiting");
    expect(h.recorder.current.samples).toBe(0);
    h.feed(0, 0, 0, 0, 30, 60);
    expect(h.recorder.interrupt().samples).toBe(0);
  });
  it("requires both arms to excursion and return together for bilateral capture", () => {
    const h = harness("bilateral");
    h.feed(0, 0, 0, 0);
    [20, 50, 80, 70, 40, 10, 0, 0, 0, 0].forEach((angle, i) =>
      h.recorder.push(syntheticReferencePose(angle, 0, h.time + (i + 1) * 100), 640, 480));
    expect(h.recorder.current.motion).toBeUndefined();
  });
  it("rejects a reversal and a long unfinished attempt", () => {
    const h = harness();
    h.feed(0, 0, 0, 0, 20, 60, 40, 80, 60, 20, 0, 0, 0, 0);
    expect(h.recorder.current.motion).toBeUndefined();
    expect(h.recorder.current.message).toContain("reversal");
    h.feed(0, 0, 0, 0, 30, ...Array(201).fill(70));
    expect(h.recorder.current.motion).toBeUndefined();
    expect(h.recorder.current.samples).toBe(0);
  });
  it("samples at a bounded cadence and excludes unrelated or invalid body parts and depth", () => {
    const h = harness();
    const points = syntheticReferencePose(0, 0, 0);
    points.imageLandmarks.push({ name: "nose", x: .5, y: .1, z: .1, visibility: .99 });
    points.imageLandmarks.find((p) => p.name === "left_knee")!.visibility = .1;
    points.imageLandmarks.find((p) => p.name === "left_shoulder")!.z = .4;
    const sample = referenceSample(points, "left", 640, 480)!.sample;
    expect(sample.landmarks.some((p) => p.name === "nose" || p.name === "left_knee" || p.z !== undefined)).toBe(false);
    h.feed(0, 0, 0, 0, 20, 60);
    const count = h.recorder.current.samples;
    h.recorder.push(syntheticReferencePose(70, 0, h.time + 40), 640, 480);
    expect(h.recorder.current.samples).toBe(count);
  });
  it("letterboxes a wide camera without stretching the observed geometry", () => {
    const a = referenceSample(syntheticReferencePose(75, 0, 0, 640, 480), "left", 640, 480)!;
    const b = referenceSample(syntheticReferencePose(75, 0, 0, 1280, 720), "left", 1280, 720)!;
    expect(b.low).toBeCloseTo(a.low);
    const get = (s: typeof a, name: string) => s.sample.landmarks.find((p) => p.name === name)!;
    const slope = (s: typeof a) => (get(s, "left_elbow").y - get(s, "left_shoulder").y) / (get(s, "left_elbow").x - get(s, "left_shoulder").x);
    expect(slope(b)).toBeCloseTo(slope(a));
    const h = new ReferenceRecorder("left", id, date);
    SYNTHETIC_REFERENCE_ANGLES.forEach((angle, i) => h.push(syntheticReferencePose(angle, 0, i * 100, 1280, 720), 1280, 720));
    expect(h.current.stage).toBe("complete");
  });
});

describe("reference validation and playback", () => {
  const fixture = () => structuredClone(makeSyntheticReference("left"));
  it("rejects malformed payloads, over-limit frames, invalid metadata and inconsistent durations", () => {
    expect(validateReferenceMotion(null).ok).toBe(false);
    expect(validateReferenceMotion({ frames: Array(MAX_REFERENCE_FRAMES + 1).fill(null) }).ok).toBe(false);
    expect(validateReferenceMotion({ ...fixture(), schemaVersion: "unknown" }).ok).toBe(false);
    expect(validateReferenceMotion({ ...fixture(), durationMs: 4 }).ok).toBe(false);
    expect(validateReferenceMotion({ ...fixture(), video: "not supported" }).ok).toBe(false);
  });
  it("rejects missing, duplicate or unreliable required landmarks and inconsistent confidence", () => {
    const a = fixture(); a.frames[2].landmarks = a.frames[2].landmarks.filter((p) => p.name !== "left_wrist");
    expect(validateReferenceMotion(a).ok).toBe(false);
    const b = fixture(); b.frames[2].landmarks[0] = b.frames[2].landmarks[1];
    expect(validateReferenceMotion(b).ok).toBe(false);
    const c = fixture(); c.frames[2].confidence = .8;
    expect(validateReferenceMotion(c).ok).toBe(false);
    const d = fixture(); d.frames[2].landmarks[0].visibility = .2;
    expect(validateReferenceMotion(d).ok).toBe(false);
  });
  it("rejects duplicate, fractional and sparse timestamps", () => {
    const a = fixture(); a.frames[2].timestampMs = a.frames[1].timestampMs;
    expect(validateReferenceMotion(a).ok).toBe(false);
    const b = fixture(); b.frames[2].timestampMs += .5;
    expect(validateReferenceMotion(b).ok).toBe(false);
    const c = fixture(); c.frames.splice(2, 4);
    expect(validateReferenceMotion(c).ok).toBe(false);
  });
  it("interpolates common points and never fills missing optional joints", () => {
    const motion = fixture();
    motion.frames[1].landmarks = motion.frames[1].landmarks.filter((p) => p.name !== "right_ankle");
    expect(validateReferenceMotion(motion).ok).toBe(true);
    const a = motion.frames[0], b = motion.frames[1], time = (a.timestampMs + b.timestampMs) / 2;
    const sample = interpolateReference(motion, time)!;
    const left = (f: typeof a) => f.landmarks.find((p) => p.name === "left_elbow")!;
    expect(left(sample).x).toBeCloseTo((left(a).x + left(b).x) / 2);
    expect(sample.landmarks.some((p) => p.name === "right_ankle")).toBe(false);
    expect(sample.confidence).toBe(Math.min(a.confidence, b.confidence));
    expect(interpolateReference(motion, 0)?.landmarks.some((p) => p.name === "right_ankle")).toBe(true);
  });
  it("clamps playback to real endpoints and rejects interpolation over a gap", () => {
    const motion = fixture();
    expect(interpolateReference(motion, -100)?.timestampMs).toBe(0);
    expect(interpolateReference(motion, 999999)?.timestampMs).toBe(motion.durationMs);
    expect(interpolateReference(motion, NaN)).toBeNull();
    const sparse: ReferenceMotion = { ...motion, frames: [motion.frames[0], motion.frames.at(-1)!] };
    expect(interpolateReference(sparse, 500)).toBeNull();
  });
});
