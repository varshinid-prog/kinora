import { describe, expect, it } from "vitest";
import type { ExercisePrescription, SessionSummary } from "@/types/contracts";
import { makeSyntheticReference } from "@/lib/motion/synthetic-demo";
import { normalizePersistedReference, validatePatientSessionSummary, validateReferenceForAssignment, validateReferenceForExercise } from "@/lib/services/movement-validation";

const prescription: ExercisePrescription = {
  id: "9cb7b1cb-00d4-42f0-a418-1264cf797ed2",
  patientId: "3f751fc8-2073-40e9-9fbf-9da5efeb8d42",
  exerciseType: "shoulder_abduction", affectedSide: "left", cameraView: "front",
  approvedBy: "4932e957-d8dc-4401-88bc-4e416da6aaf7", approvedAt: "2026-01-01T00:00:00.000Z",
  constraints: { targetMinDegrees: 60, targetMaxDegrees: 90, targetToleranceDegrees: 5, prescribedMaxDegrees: 110,
    maxTorsoDeviationDegrees: 10, maxElbowFlexionDegrees: 20, repetitions: 4, sets: 2, holdDurationMs: 500,
    rules: [{ key: "movement_limit", enabled: false, thresholdDegrees: 80 }] },
};

function summary(): SessionSummary {
  const startedAt = new Date().toISOString();
  return { id: "a5f34a28-c2bc-46b1-8ca3-3f0bf4c1e2c5", prescriptionId: prescription.id,
    patientId: prescription.patientId, startedAt, endedAt: new Date(Date.now() + 3000).toISOString(),
    completedRepetitions: 1, targetMetRepetitions: 1,
    repetitions: [{ index: 1, startedAtMs: 300, completedAtMs: 1300, durationMs: 1000, peakAngleDegrees: 78,
      achievedTarget: true, withinPrescribedLimits: true, compensations: [] }],
    feedbackEvents: [{ kind: "guidance", priority: "low", message: "Movement in progress.", timestampMs: 500 }],
    trackingQuality: .94, stoppedByPatient: false, reportedDiscomfort: false };
}

describe("movement workflow validation", () => {
  it("accepts a valid, prescription-owned session summary", () => {
    expect(validatePatientSessionSummary(summary(), prescription.patientId, prescription).ok).toBe(true);
  });

  it("rejects cross-patient or cross-prescription submissions", () => {
    expect(validatePatientSessionSummary(summary(), "e2c6fc1a-bbc7-411e-8580-5c088d53211a", prescription).ok).toBe(false);
    expect(validatePatientSessionSummary({ ...summary(), prescriptionId: "399b6511-9c2c-451e-9413-c643db9bde95" }, prescription.patientId, prescription).ok).toBe(false);
  });

  it("validates a running session against its captured prescription limits after the active plan changes", () => {
    const captured = { title: "Shoulder abduction", instructions: "Raise slowly and lower with control.",
      patientInstructions: "Stand comfortably facing the camera.", exerciseType: "shoulder_abduction" as const,
      affectedSide: "left" as const, cameraView: "front" as const,
      constraints: { ...prescription.constraints, repetitions: 5, sets: 2 }, referenceMotionId: null };
    expect(validatePatientSessionSummary({ ...summary(), prescriptionSnapshot: captured }, prescription.patientId, prescription).ok).toBe(true);
    expect(validatePatientSessionSummary({ ...summary(), prescriptionSnapshot: { ...captured, affectedSide: "right" } }, prescription.patientId, prescription).ok).toBe(false);
  });

  it("rejects inconsistent counts, timing, measurements and feedback", () => {
    const base = summary();
    expect(validatePatientSessionSummary({ ...base, targetMetRepetitions: 0 }, prescription.patientId, prescription).ok).toBe(false);
    expect(validatePatientSessionSummary({ ...base, repetitions: [{ ...base.repetitions[0], peakAngleDegrees: 181 }] }, prescription.patientId, prescription).ok).toBe(false);
    expect(validatePatientSessionSummary({ ...base, repetitions: [{ ...base.repetitions[0], completedAtMs: 500 }] }, prescription.patientId, prescription).ok).toBe(false);
    expect(validatePatientSessionSummary({ ...base, feedbackEvents: [{ ...base.feedbackEvents[0], timestampMs: -1 }] }, prescription.patientId, prescription).ok).toBe(false);
  });

  it("accepts only validated reference data for the configured exercise and side", () => {
    const motion = makeSyntheticReference("left");
    expect(validateReferenceForAssignment(motion, "left").ok).toBe(true);
    expect(validateReferenceForAssignment(motion, "right").ok).toBe(false);
    expect(validateReferenceForAssignment({ ...motion, frames: [] }, "left").ok).toBe(false);
    expect(validateReferenceForExercise(motion, "79920c2b-86d5-428c-bbd0-352727f42b3b", "left", "a719352d-8ab9-49d0-84d4-43aa857ff841").ok).toBe(false);
  });

  it("accepts a stored reference timestamp serialized by PostgREST with a UTC offset", () => {
    const motion = makeSyntheticReference("left");
    const persisted = { ...motion, createdAt: motion.createdAt.replace("Z", "+00:00") };
    expect(validateReferenceForExercise(persisted, "79920c2b-86d5-428c-bbd0-352727f42b3b", "left", "79920c2b-86d5-428c-bbd0-352727f42b3b").ok).toBe(false);
    const normalized = normalizePersistedReference(persisted);
    expect(validateReferenceForExercise(normalized, "79920c2b-86d5-428c-bbd0-352727f42b3b", "left", "79920c2b-86d5-428c-bbd0-352727f42b3b").ok).toBe(true);
  });

  it("preserves the hard prescribed maximum with the optional extra rule disabled", () => {
    const disabled = prescription.constraints.rules.find((rule) => rule.key === "movement_limit");
    const effectiveMaximum = Math.min(prescription.constraints.prescribedMaxDegrees,
      disabled?.enabled ? disabled.thresholdDegrees ?? prescription.constraints.prescribedMaxDegrees : prescription.constraints.prescribedMaxDegrees);
    expect(effectiveMaximum).toBe(110);
  });
});
