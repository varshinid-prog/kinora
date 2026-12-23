import { describe, expect, it } from "vitest";
import { angleBetween, assessShoulderTracking, shoulderElevation } from "@/lib/biomechanics/shoulder";
import { makePoseFrame, POSE_LANDMARK_NAMES } from "@/lib/pose/landmarks";
import { PoseSmoother } from "@/lib/pose/smoothing";
import { syntheticPose } from "./fixtures";

describe("shoulder elevation (synthetic image landmarks)", () => {
  it("distinguishes anatomical left and right regardless of display mirroring", () => {
    const frame = syntheticPose();
    for (const mirroredForDisplay of [true, false]) {
      const pose = { ...frame, mirroredForDisplay };
      expect(shoulderElevation(pose, "left", 640, 480)).toBeCloseTo(90);
      expect(shoulderElevation(pose, "right", 640, 480)).toBeCloseTo(0);
    }
  });

  it("uses aspect-corrected pixels and not raw normalised coordinates", () => {
    const frame = syntheticPose();
    // 0.15 * 640 = 0.20 * 480, so the projected arm angle is 45°.
    Object.assign(frame.imageLandmarks[4], { x: 0.75, y: 0.5 });
    expect(shoulderElevation(frame, "left", 640, 480)).toBeCloseTo(45);
  });

  it("measures relative to torso rather than camera vertical", () => {
    const frame = syntheticPose();
    Object.assign(frame.imageLandmarks[2], { x: 0.8, y: 0.5 });
    Object.assign(frame.imageLandmarks[3], { x: 0.6, y: 0.5 });
    Object.assign(frame.imageLandmarks[4], { x: 0.8, y: 0.5 });
    expect(shoulderElevation(frame, "left", 640, 480)).toBeCloseTo(0);
  });

  it("measures overhead as 180 degrees", () => {
    const frame = syntheticPose();
    Object.assign(frame.imageLandmarks[4], { x: 0.6, y: 0.1 });
    expect(shoulderElevation(frame, "left", 640, 480)).toBeCloseTo(180);
  });

  it("abstains for degenerate vectors, tiny segments and invalid dimensions", () => {
    expect(angleBetween({ x: 0, y: 0 }, { x: 1, y: 0 })).toBeNull();
    expect(angleBetween({ x: Infinity, y: 0 }, { x: 1, y: 0 })).toBeNull();
    const frame = syntheticPose();
    Object.assign(frame.imageLandmarks[4], { x: 0.6, y: 0.3 });
    expect(shoulderElevation(frame, "left", 640, 480)).toBeNull();
    expect(shoulderElevation(frame, "right", 0, 480)).toBeNull();
  });

  it("abstains on low visibility, low presence and absent required points", () => {
    const frame = syntheticPose();
    frame.imageLandmarks[4].visibility = 0.5;
    expect(assessShoulderTracking(frame)).toMatchObject({ status: "limited", confidence: 0.5, missingLandmarks: ["left_elbow"] });
    expect(shoulderElevation(frame, "left", 640, 480)).toBeNull();
    frame.imageLandmarks[4].visibility = 0.95;
    frame.imageLandmarks[4].presence = 0.3;
    expect(shoulderElevation(frame, "left", 640, 480)).toBeNull();
    frame.imageLandmarks = frame.imageLandmarks.filter((p) => p.name !== "left_hip");
    expect(shoulderElevation(frame, "right", 640, 480)).toBeNull();
    frame.imageLandmarks = [];
    expect(assessShoulderTracking(frame)).toMatchObject({ status: "lost", confidence: 0 });
  });
});

describe("pose conversion and smoothing", () => {
  it("maps anatomical names, omits invalid image landmarks, and retains separate world estimates", () => {
    const raw = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9, presence: 0.8 }));
    raw[11].x = 1.2;
    raw[12].x = NaN;
    const world = raw.map(() => ({ x: -0.2, y: 0.7, z: 0.1, visibility: 0.9 }));
    const pose = makePoseFrame(raw, world, 45);
    expect(POSE_LANDMARK_NAMES).toHaveLength(33);
    expect(pose.timestampMs).toBe(45);
    expect(pose.imageLandmarks).toHaveLength(31);
    expect(pose.imageLandmarks.find((p) => p.name === "left_elbow")?.presence).toBe(0.8);
    expect(pose.worldLandmarks?.find((p) => p.name === "left_shoulder")?.x).toBe(-0.2);
  });

  it("smooths positions without increasing confidence or filling missing data", () => {
    const smoother = new PoseSmoother();
    smoother.push(syntheticPose());
    const next = syntheticPose(34);
    next.imageLandmarks[4].x = 0.7;
    next.imageLandmarks[4].visibility = 0.8;
    const result = smoother.push(next);
    expect(result.imageLandmarks[4].x).toBeGreaterThan(0.7);
    expect(result.imageLandmarks[4].x).toBeLessThan(0.8);
    expect(result.imageLandmarks[4].visibility).toBe(0.8);

    const missing = syntheticPose(68);
    missing.imageLandmarks = missing.imageLandmarks.filter((point) => point.name !== "left_elbow");
    expect(smoother.push(missing).imageLandmarks.find((point) => point.name === "left_elbow")).toBeUndefined();
    const reacquired = syntheticPose(102);
    reacquired.imageLandmarks[4].x = 0.62;
    expect(smoother.push(reacquired).imageLandmarks[4].x).toBe(0.62);
  });

  it("does not smear low-confidence points or bridge a long frame gap", () => {
    const smoother = new PoseSmoother();
    smoother.push(syntheticPose());
    const low = syntheticPose(34);
    low.imageLandmarks[4].visibility = 0.3;
    low.imageLandmarks[4].x = 0.63;
    expect(smoother.push(low).imageLandmarks[4].x).toBe(0.63);
    const afterLow = syntheticPose(68);
    afterLow.imageLandmarks[4].x = 0.9;
    expect(smoother.push(afterLow).imageLandmarks[4].x).toBe(0.9);
    const afterGap = syntheticPose(500);
    expect(smoother.push(afterGap).imageLandmarks[4].x).toBe(0.8);
  });
});
