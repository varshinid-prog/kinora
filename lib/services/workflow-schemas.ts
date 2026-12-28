import { z } from "zod";
import { exerciseConstraintsSchema } from "@/types/contracts";

export const therapistPatientInputSchema = z.object({
  displayLabel: z.string().trim().min(2, "Enter a patient display name.").max(80),
  affectedSide: z.preprocess((value) => value === "" ? null : value, z.enum(["left", "right", "bilateral"]).nullable()),
  rehabilitationNotes: z.string().trim().max(2000),
});

export const exerciseAssignmentInputSchema = z.object({
  patientId: z.uuid(),
  title: z.string().trim().min(3, "Enter an exercise name.").max(120),
  instructions: z.string().trim().min(8, "Add clear instructions for the exercise.").max(3000),
  patientInstructions: z.string().trim().max(3000),
  affectedSide: z.enum(["left", "right", "bilateral"]),
  constraints: exerciseConstraintsSchema,
  referenceMotionId: z.uuid(),
}).superRefine((value, ctx) => {
  if (value.constraints.targetMaxDegrees < 10) {
    ctx.addIssue({ code: "custom", message: "The target maximum must be at least 10 degrees for this prototype.", path: ["constraints", "targetMaxDegrees"] });
  }
  if (new Set(value.constraints.rules.map((rule) => rule.key)).size !== value.constraints.rules.length) {
    ctx.addIssue({ code: "custom", message: "Each movement rule must appear only once.", path: ["constraints", "rules"] });
  }
  if (value.constraints.minSpeedDegreesPerSecond !== undefined
    && value.constraints.maxSpeedDegreesPerSecond !== undefined
    && value.constraints.minSpeedDegreesPerSecond > value.constraints.maxSpeedDegreesPerSecond) {
    ctx.addIssue({ code: "custom", message: "Minimum tempo must not exceed maximum tempo.", path: ["constraints", "minSpeedDegreesPerSecond"] });
  }
  const movementLimit = value.constraints.rules.find((rule) => rule.key === "movement_limit");
  if (movementLimit?.enabled && movementLimit.thresholdDegrees === undefined) {
    ctx.addIssue({ code: "custom", message: "Set the additional movement limit or turn that optional rule off.", path: ["constraints", "rules"] });
  }
  if (movementLimit?.enabled && movementLimit.thresholdDegrees !== undefined
    && (movementLimit.thresholdDegrees < value.constraints.targetMaxDegrees || movementLimit.thresholdDegrees > value.constraints.prescribedMaxDegrees)) {
    ctx.addIssue({ code: "custom", message: "The additional limit must be at least the target maximum and no higher than the prescribed maximum.", path: ["constraints", "rules"] });
  }
  const effectiveLimit = Math.min(value.constraints.prescribedMaxDegrees,
    movementLimit?.enabled ? movementLimit.thresholdDegrees ?? value.constraints.prescribedMaxDegrees : value.constraints.prescribedMaxDegrees);
  const observableMax = Math.min(value.constraints.targetMaxDegrees, effectiveLimit);
  if (observableMax < 10 || effectiveLimit < Math.max(Math.min(18, observableMax * .4) + 1,
    value.constraints.targetMinDegrees - value.constraints.targetToleranceDegrees)) {
    ctx.addIssue({ code: "custom", message: "The configured movement limit leaves no observable target range.", path: ["constraints", "rules"] });
  }
});

export const patientConcernInputSchema = z.object({
  originalText: z.string().trim().min(8, "Describe what you noticed in a few words.").max(5000, "Keep this report under 5,000 characters."),
  sessionId: z.preprocess((value) => value === "" ? null : value, z.uuid().nullable()),
});

export const therapistConcernReviewSchema = z.object({
  concernId: z.uuid(),
  response: z.string().trim().max(2000, "Keep your response under 2,000 characters."),
});

export const prescriptionStatusInputSchema = z.object({
  patientId: z.uuid(),
  prescriptionId: z.uuid(),
  status: z.enum(["active", "paused", "completed", "cancelled"]),
});

export const prescriptionEditInputSchema = z.object({
  patientId: z.uuid(),
  prescriptionId: z.uuid(),
  title: z.string().trim().min(3, "Enter an exercise name.").max(120, "Keep the exercise name under 120 characters."),
  instructions: z.string().trim().min(8, "Add clear instructions for the exercise.").max(3000, "Keep instructions under 3,000 characters."),
  patientInstructions: z.string().trim().max(3000, "Keep patient instructions under 3,000 characters."),
  constraints: exerciseConstraintsSchema,
}).strict();

export type TherapistPatientInput = z.infer<typeof therapistPatientInputSchema>;
export type ExerciseAssignmentInput = z.infer<typeof exerciseAssignmentInputSchema>;
