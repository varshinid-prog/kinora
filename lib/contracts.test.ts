import { describe, expect, it } from "vitest";
import { exerciseConstraintsSchema, motionFrameSchema } from "@/types/contracts";

describe("shared contract validation", () => {
  it("accepts a valid patient-specific movement envelope", () => {
    expect(exerciseConstraintsSchema.safeParse({ targetMinDegrees: 70, targetMaxDegrees: 90, targetToleranceDegrees: 8, prescribedMaxDegrees: 100, maxTorsoDeviationDegrees: 12, maxElbowFlexionDegrees: 20, repetitions: 8, sets: 2, holdDurationMs: 500, rules: [{ key: "torso_deviation", enabled: true }] }).success).toBe(true);
  });
  it("rejects a target above the prescribed maximum", () => {
    expect(exerciseConstraintsSchema.safeParse({ targetMinDegrees: 70, targetMaxDegrees: 110, targetToleranceDegrees: 8, prescribedMaxDegrees: 100, maxTorsoDeviationDegrees: 12, maxElbowFlexionDegrees: 20, repetitions: 8, sets: 2, holdDurationMs: 500, rules: [] }).success).toBe(false);
  });
  it("rejects invalid image coordinates and confidence", () => {
    expect(motionFrameSchema.safeParse({ timestampMs: 0, landmarks: [{ name: "shoulder", x: 1.1, y: 0.5, visibility: 0.9 }], confidence: 1.2 }).success).toBe(false);
  });
});
