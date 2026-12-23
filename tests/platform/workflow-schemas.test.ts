import { describe, expect, it } from "vitest";
import { exerciseAssignmentInputSchema, therapistPatientInputSchema } from "@/lib/services/workflow-schemas";

const validAssignment = {
  patientId: "8cf46e13-ea90-4b23-8f46-7c5550f29ea1",
  title: "Shoulder abduction",
  instructions: "Raise your arm slowly to the side and lower with control.",
  patientInstructions: "Stand in front of the camera and move without pain.",
  affectedSide: "right",
  referenceMotionId: "0c11b055-5c91-45a2-8ee9-f2e705015d88",
  constraints: {
    targetMinDegrees: 70, targetMaxDegrees: 100, targetToleranceDegrees: 10,
    prescribedMaxDegrees: 120, maxTorsoDeviationDegrees: 10, maxElbowFlexionDegrees: 20,
    repetitions: 8, sets: 2, holdDurationMs: 500,
    minSpeedDegreesPerSecond: 8, maxSpeedDegreesPerSecond: 90,
    rules: [{ key: "torso_deviation", enabled: true }, { key: "movement_limit", enabled: true, thresholdDegrees: 110 }],
  },
};

describe("therapist workflow validation", () => {
  it("normalizes patient labels and accepts an unrecorded side", () => {
    expect(therapistPatientInputSchema.parse({ displayLabel: "  Demo Patient  ", affectedSide: "", rehabilitationNotes: "" })).toMatchObject({ displayLabel: "Demo Patient", affectedSide: null });
  });

  it("requires a valid shoulder abduction envelope", () => {
    expect(exerciseAssignmentInputSchema.safeParse(validAssignment).success).toBe(true);
    expect(exerciseAssignmentInputSchema.safeParse({ ...validAssignment, constraints: { ...validAssignment.constraints, targetMaxDegrees: 130 } }).success).toBe(false);
  });

  it("rejects mismatched speed thresholds and malformed patients", () => {
    expect(exerciseAssignmentInputSchema.safeParse({ ...validAssignment, constraints: { ...validAssignment.constraints, minSpeedDegreesPerSecond: 100, maxSpeedDegreesPerSecond: 50 } }).success).toBe(false);
    expect(therapistPatientInputSchema.safeParse({ displayLabel: "x", affectedSide: "unknown", rehabilitationNotes: "" }).success).toBe(false);
  });
});
