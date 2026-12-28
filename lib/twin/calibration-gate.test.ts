import { describe, expect, it } from "vitest";
import { patientCalibrationFor } from "@/lib/twin/calibration-gate";
import { makeSyntheticReference } from "@/lib/motion/synthetic-demo";
import { retargetReferenceFrame } from "@/lib/twin/retarget";

const patientId = "7ced8f16-71f9-4bd3-96d7-22463aa51a6d";
const profile = { patientId, proportions: { shoulderWidthRatio: .92, torsoLengthRatio: 1, upperArmLengthRatio: .48,
  forearmLengthRatio: .43, sampleCount: 24 }, calibratedAt: "2026-12-27T00:00:00.000Z", schemaVersion: "1.0.0" } as const;

describe("patient calibration gate", () => {
  it("only unlocks the proportional model for a valid calibration owned by the active patient", () => {
    expect(patientCalibrationFor(profile, patientId)).toEqual(profile);
    expect(patientCalibrationFor(profile, "2b3fdc7a-bdb2-44b6-8d3d-577679259f93")).toBeNull();
    expect(patientCalibrationFor({ ...profile, proportions: { ...profile.proportions, upperArmLengthRatio: -1 } }, patientId)).toBeNull();
    expect(patientCalibrationFor(null, patientId)).toBeNull();
  });

  it("keeps the original reference immutable when a twin receives it", () => {
    const reference = makeSyntheticReference("right");
    const before = structuredClone(reference);
    for (const frame of reference.frames) retargetReferenceFrame(frame, profile, reference.affectedSide);
    expect(reference).toEqual(before);
    expect(reference.affectedSide).toBe("right");
  });
});
