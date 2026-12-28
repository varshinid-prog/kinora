import { z } from "zod";
import { prescriptionHistorySnapshotSchema, type ExerciseConstraints, type ExercisePrescription, type SessionSummary } from "@/types/contracts";
import { validateReferenceMotion } from "@/lib/motion/reference";

export const compensationEventSchema = z.object({
  rule: z.enum(["torso_deviation", "elbow_flexion", "movement_limit", "movement_speed"]),
  observedDegrees: z.number().finite().min(0).max(180).optional(),
  thresholdDegrees: z.number().finite().min(0).max(180).optional(),
  timestampMs: z.number().finite().min(0).max(14_400_000),
  message: z.string().trim().min(1).max(500),
}).strict();

export const feedbackEventSchema = z.object({
  kind: z.enum(["guidance", "tracking", "limit", "discomfort"]),
  priority: z.enum(["low", "normal", "high"]),
  message: z.string().trim().min(1).max(500),
  timestampMs: z.number().finite().min(0).max(14_400_000),
}).strict();

const repetitionSchema = z.object({
  index: z.number().int().positive().max(2000),
  startedAtMs: z.number().int().min(0).max(14_400_000),
  completedAtMs: z.number().int().min(0).max(14_400_000),
  peakAngleDegrees: z.number().finite().min(0).max(180),
  achievedTarget: z.boolean(),
  withinPrescribedLimits: z.boolean(),
  compensations: z.array(compensationEventSchema).max(4),
  durationMs: z.number().int().min(0).max(14_400_000),
}).strict().superRefine((rep, ctx) => {
  if (rep.completedAtMs < rep.startedAtMs || rep.durationMs !== rep.completedAtMs - rep.startedAtMs) {
    ctx.addIssue({ code: "custom", message: "Repetition times are inconsistent.", path: ["durationMs"] });
  }
  if (new Set(rep.compensations.map((event) => event.rule)).size !== rep.compensations.length) {
    ctx.addIssue({ code: "custom", message: "Each compensation type may appear once per repetition.", path: ["compensations"] });
  }
});

export const sessionSummarySchema = z.object({
  id: z.uuid(),
  prescriptionId: z.uuid(),
  patientId: z.uuid(),
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime(),
  completedRepetitions: z.number().int().min(0).max(2000),
  targetMetRepetitions: z.number().int().min(0).max(2000),
  repetitions: z.array(repetitionSchema).max(2000),
  feedbackEvents: z.array(feedbackEventSchema).max(2000),
  trackingQuality: z.number().finite().min(0).max(1),
  stoppedByPatient: z.boolean(),
  reportedDiscomfort: z.boolean(),
  prescriptionSnapshot: prescriptionHistorySnapshotSchema.optional(),
}).strict();

export type SessionValidation = { ok: true; summary: SessionSummary } | { ok: false; message: string };

export function validateSupportedAbductionConstraints(constraints: ExerciseConstraints): { ok: true } | { ok: false; message: string } {
  if (constraints.targetMaxDegrees < 10) return { ok: false, message: "This prototype cannot assess target ranges below 10 degrees." };
  if (constraints.minSpeedDegreesPerSecond !== undefined && constraints.maxSpeedDegreesPerSecond !== undefined
      && constraints.minSpeedDegreesPerSecond > constraints.maxSpeedDegreesPerSecond) {
    return { ok: false, message: "The prescribed speed range is invalid." };
  }
  if (new Set(constraints.rules.map((rule) => rule.key)).size !== constraints.rules.length) {
    return { ok: false, message: "The prescription contains duplicate movement rules." };
  }
  const limit = Math.min(constraints.prescribedMaxDegrees,
    constraints.rules.find((rule) => rule.key === "movement_limit" && rule.enabled)?.thresholdDegrees ?? constraints.prescribedMaxDegrees);
  const observableMax = Math.min(constraints.targetMaxDegrees, limit);
  if (observableMax < 10 || limit < Math.max(Math.min(18, observableMax * .4) + 1, constraints.targetMinDegrees - constraints.targetToleranceDegrees)) {
    return { ok: false, message: "The configured movement limit leaves no observable target range." };
  }
  return { ok: true };
}

export function validatePatientSessionSummary(value: unknown, patientId: string, prescription: ExercisePrescription): SessionValidation {
  const parsed = sessionSummarySchema.safeParse(value);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Session results are invalid." };
  const summary = parsed.data;
  const started = Date.parse(summary.startedAt);
  const ended = Date.parse(summary.endedAt);
  const snapshot = summary.prescriptionSnapshot;
  const activeConstraints = snapshot?.constraints ?? prescription.constraints;
  const maxRepetitions = activeConstraints.sets * activeConstraints.repetitions;
  if (summary.patientId !== patientId || summary.patientId !== prescription.patientId || summary.prescriptionId !== prescription.id) {
    return { ok: false, message: "Session results do not match this patient and prescription." };
  }
  if (snapshot && (snapshot.exerciseType !== prescription.exerciseType || snapshot.affectedSide !== prescription.affectedSide || snapshot.cameraView !== prescription.cameraView)) {
    return { ok: false, message: "Session prescription snapshot does not match this exercise and anatomical side." };
  }
  if (ended < started || ended - started > 4 * 60 * 60 * 1000 || started > Date.now() + 5 * 60 * 1000) {
    return { ok: false, message: "Session timestamps are outside the accepted range." };
  }
  if (summary.completedRepetitions !== summary.repetitions.length || summary.completedRepetitions > maxRepetitions
      || summary.targetMetRepetitions > summary.completedRepetitions
      || summary.targetMetRepetitions !== summary.repetitions.filter((rep) => rep.achievedTarget).length
      || summary.repetitions.some((rep, i) => rep.index !== i + 1 || rep.completedAtMs > ended - started + 5000
        || rep.compensations.some((event) => event.timestampMs < rep.startedAtMs || event.timestampMs > rep.completedAtMs)
        || (rep.achievedTarget && !rep.withinPrescribedLimits))
      || (summary.reportedDiscomfort && !summary.stoppedByPatient)) {
    return { ok: false, message: "Session counts or completion flags are inconsistent with the prescription." };
  }
  return { ok: true, summary };
}

export function validateReferenceForAssignment(value: unknown, affectedSide: string) {
  const result = validateReferenceMotion(value);
  if (!result.ok) return result;
  if (result.motion.exerciseType !== "shoulder_abduction" || result.motion.affectedSide !== affectedSide
      || result.motion.id !== (value as { id?: unknown }).id) {
    return { ok: false as const, message: "Reference recording does not match the approved exercise and affected side." };
  }
  return result;
}

export function validateReferenceForExercise(value: unknown, exerciseId: string, affectedSide: string, referenceExerciseId: string) {
  const result = validateReferenceForAssignment(value, affectedSide);
  if (!result.ok) return result;
  if (referenceExerciseId !== exerciseId) return { ok: false as const, message: "Saved reference belongs to a different exercise." };
  return result;
}

/** PostgREST serializes timestamptz with an explicit offset; normalize it to the
 * canonical UTC form expected by the transport contract before validating stored data. */
export function normalizePersistedReference(value: unknown): unknown {
  if (!value || typeof value !== "object" || !("createdAt" in value) || typeof value.createdAt !== "string") return value;
  const timestamp = Date.parse(value.createdAt);
  if (!Number.isFinite(timestamp)) return value;
  return { ...value, createdAt: new Date(timestamp).toISOString() };
}
