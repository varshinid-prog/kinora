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
  referenceMotionId: z.uuid().nullable(),
}).superRefine((value, ctx) => {
  if (value.constraints.minSpeedDegreesPerSecond !== undefined
    && value.constraints.maxSpeedDegreesPerSecond !== undefined
    && value.constraints.minSpeedDegreesPerSecond > value.constraints.maxSpeedDegreesPerSecond) {
    ctx.addIssue({ code: "custom", message: "Minimum tempo must not exceed maximum tempo.", path: ["constraints", "minSpeedDegreesPerSecond"] });
  }
});

export type TherapistPatientInput = z.infer<typeof therapistPatientInputSchema>;
export type ExerciseAssignmentInput = z.infer<typeof exerciseAssignmentInputSchema>;
