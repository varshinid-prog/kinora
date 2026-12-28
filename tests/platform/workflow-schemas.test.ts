import { describe, expect, it } from "vitest";
import { exerciseAssignmentInputSchema, patientConcernInputSchema, prescriptionEditInputSchema, prescriptionStatusInputSchema, therapistConcernReviewSchema, therapistPatientInputSchema } from "@/lib/services/workflow-schemas";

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

  it("validates an existing prescription edit without requiring a reference recording", () => {
    const edit = { patientId: validAssignment.patientId, prescriptionId: validAssignment.referenceMotionId,
      title: validAssignment.title, instructions: validAssignment.instructions, patientInstructions: validAssignment.patientInstructions,
      constraints: { ...validAssignment.constraints, repetitions: 5 } };
    expect(prescriptionEditInputSchema.safeParse(edit).success).toBe(true);
    expect(prescriptionEditInputSchema.safeParse({ ...edit, constraints: { ...edit.constraints, repetitions: 0 } }).success).toBe(false);
    expect(prescriptionEditInputSchema.safeParse({ ...edit, patientId: "wrong" }).success).toBe(false);
  });

  it("rejects mismatched speed thresholds and malformed patients", () => {
    expect(exerciseAssignmentInputSchema.safeParse({ ...validAssignment, constraints: { ...validAssignment.constraints, minSpeedDegreesPerSecond: 100, maxSpeedDegreesPerSecond: 50 } }).success).toBe(false);
    expect(therapistPatientInputSchema.safeParse({ displayLabel: "x", affectedSide: "unknown", rehabilitationNotes: "" }).success).toBe(false);
  });

  it("accepts omitted optional tempo and additional movement limit values when that rule is off", () => {
    const constraints = { ...validAssignment.constraints, minSpeedDegreesPerSecond: undefined, maxSpeedDegreesPerSecond: undefined,
      rules: validAssignment.constraints.rules.map((rule) => rule.key === "movement_limit" ? { key: rule.key, enabled: false } : rule) };
    expect(exerciseAssignmentInputSchema.safeParse({ ...validAssignment, constraints }).success).toBe(true);
  });

  it("validates optional owned-session concern links and bounded report text", () => {
    expect(patientConcernInputSchema.parse({ originalText: "My shoulder felt uncomfortable after the session.", sessionId: "" }).sessionId).toBeNull();
    expect(patientConcernInputSchema.safeParse({ originalText: "too short", sessionId: "not-a-uuid" }).success).toBe(false);
    expect(patientConcernInputSchema.safeParse({ originalText: "a".repeat(5001), sessionId: "" }).success).toBe(false);
  });

  it("validates concern review responses and prescription status requests", () => {
    expect(therapistConcernReviewSchema.safeParse({ concernId: "4e60ebdc-5ad3-4c34-92e5-80554e73f049", response: "Please contact the clinic." }).success).toBe(true);
    expect(therapistConcernReviewSchema.safeParse({ concernId: "bad", response: "" }).success).toBe(false);
    expect(prescriptionStatusInputSchema.safeParse({ patientId: "8cf46e13-ea90-4b23-8f46-7c5550f29ea1", prescriptionId: "0c11b055-5c91-45a2-8ee9-f2e705015d88", status: "paused" }).success).toBe(true);
    expect(prescriptionStatusInputSchema.safeParse({ patientId: "bad", prescriptionId: "bad", status: "draft" }).success).toBe(false);
  });
});
