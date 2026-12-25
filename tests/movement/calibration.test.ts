import { describe, expect, it } from "vitest";
import { CALIBRATION_MIN_FRAMES, ProportionCalibrator, estimateBodyProportions } from "@/lib/twin/calibration";
import type { PoseFrame } from "@/types/contracts";

function neutralFrame(timestampMs: number, confidence = 0.95): PoseFrame {
  const points = [
    ["left_shoulder", 0.44, 0.30], ["right_shoulder", 0.56, 0.30],
    ["left_hip", 0.46, 0.55], ["right_hip", 0.54, 0.55],
    ["left_elbow", 0.42, 0.43], ["right_elbow", 0.58, 0.43],
    ["left_wrist", 0.40, 0.55], ["right_wrist", 0.60, 0.55],
  ] as const;
  return { timestampMs, mirroredForDisplay: true, imageLandmarks: points.map(([name, x, y]) => ({ name, x, y, visibility: confidence, presence: confidence })) };
}

describe("patient proportion calibration", () => {
  it("requires multiple reliable frames over time and emits only relative measurements", () => {
    const calibrator = new ProportionCalibrator("4a634bdc-c364-463d-bc7d-df26624fa13d", () => "2026-12-25T10:00:00.000Z");
    for (let index = 0; index < CALIBRATION_MIN_FRAMES - 1; index++) calibrator.add(neutralFrame(index * 100), 640, 480);
    expect(calibrator.result().ok).toBe(false);
    calibrator.add(neutralFrame((CALIBRATION_MIN_FRAMES - 1) * 100), 640, 480);
    const result = calibrator.result();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.proportions.sampleCount).toBe(CALIBRATION_MIN_FRAMES);
      expect(result.profile.proportions.torsoLengthRatio).toBeGreaterThan(0);
      expect(result.profile.proportions.torsoLengthRatio).toBeLessThan(1);
      expect(result.profile.proportions.shoulderWidthRatio).toBeLessThan(1);
    }
  });

  it("rejects low confidence, out-of-view and unstable proportions", () => {
    const calibrator = new ProportionCalibrator("4a634bdc-c364-463d-bc7d-df26624fa13d");
    expect(calibrator.add(neutralFrame(0, 0.4), 640, 480).status).toBe("rejected");
    const varying = Array.from({ length: 24 }, (_, index) => ({
      shoulderWidthRatio: index % 2 ? 0.2 : 0.8,
      torsoLengthRatio: 0.5,
      upperArmLengthRatio: 0.25,
      forearmLengthRatio: 0.25,
    }));
    expect(estimateBodyProportions(varying).ok).toBe(false);
    const incomplete = neutralFrame(100);
    expect(calibrator.add({ ...incomplete, imageLandmarks: incomplete.imageLandmarks.slice(0, 2) }, 640, 480).status).toBe("rejected");
  });

  it("does not sample the same camera interval repeatedly", () => {
    const calibrator = new ProportionCalibrator("4a634bdc-c364-463d-bc7d-df26624fa13d");
    calibrator.add(neutralFrame(0), 640, 480);
    for (let time = 10; time < 80; time += 10) calibrator.add(neutralFrame(time), 640, 480);
    expect(calibrator.result().ok).toBe(false);
  });
});
