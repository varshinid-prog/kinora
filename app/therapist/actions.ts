"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPlatformAccount } from "@/lib/supabase/account";
import { getServerSupabaseClient } from "@/lib/supabase/server";
import { exerciseAssignmentInputSchema, therapistPatientInputSchema } from "@/lib/services/workflow-schemas";

export interface FormActionState {
  message: string;
}

function stringField(data: FormData, key: string): string {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

function numberField(data: FormData, key: string): number {
  const raw = stringField(data, key).trim();
  return raw ? Number(raw) : Number.NaN;
}

function optionalNumberField(data: FormData, key: string): number | undefined {
  const raw = stringField(data, key).trim();
  return raw ? Number(raw) : undefined;
}

function checked(data: FormData, key: string): boolean {
  return stringField(data, key) === "on";
}

export async function createPatient(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "therapist") return { message: "Your therapist session could not be verified. Sign in again." };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { message: "Patient records are unavailable because the platform is not configured." };
  const parsed = therapistPatientInputSchema.safeParse({
    displayLabel: stringField(formData, "displayLabel"),
    affectedSide: stringField(formData, "affectedSide"),
    rehabilitationNotes: stringField(formData, "rehabilitationNotes"),
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Review the patient information." };

  try {
    const { data, error } = await supabase.from("patients").insert({
      therapist_id: account.id,
      profile_id: null,
      display_label: parsed.data.displayLabel,
      affected_side: parsed.data.affectedSide,
      rehabilitation_notes: parsed.data.rehabilitationNotes,
    }).select("id").single();
    if (error || !data) return { message: "Kinora could not save this patient record. Check your connection and try again." };
    revalidatePath("/therapist");
    revalidatePath("/therapist/patients");
    redirect(`/therapist/patients/${data.id}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
    return { message: "Kinora could not save this patient record. Check your connection and try again." };
  }
}

export async function updatePatient(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "therapist") return { message: "Your therapist session could not be verified. Sign in again." };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { message: "Patient records are unavailable because the platform is not configured." };
  const id = stringField(formData, "patientId");
  const parsed = therapistPatientInputSchema.safeParse({
    displayLabel: stringField(formData, "displayLabel"),
    affectedSide: stringField(formData, "affectedSide"),
    rehabilitationNotes: stringField(formData, "rehabilitationNotes"),
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Review the patient information." };

  try {
    const { data, error } = await supabase.from("patients").update({
      display_label: parsed.data.displayLabel,
      affected_side: parsed.data.affectedSide,
      rehabilitation_notes: parsed.data.rehabilitationNotes,
    }).eq("id", id).eq("therapist_id", account.id).select("id").maybeSingle();
    if (error) return { message: "Kinora could not update this patient record. Check your connection and try again." };
    if (!data) return { message: "This patient record is no longer available to your account." };
    revalidatePath("/therapist");
    revalidatePath(`/therapist/patients/${id}`);
    redirect(`/therapist/patients/${id}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
    return { message: "Kinora could not update this patient record. Check your connection and try again." };
  }
}

export async function createExerciseAndAssign(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "therapist") return { message: "Your therapist session could not be verified. Sign in again." };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { message: "Prescriptions are unavailable because the platform is not configured." };

  const constraints = {
    targetMinDegrees: numberField(formData, "targetMinDegrees"),
    targetMaxDegrees: numberField(formData, "targetMaxDegrees"),
    targetToleranceDegrees: numberField(formData, "targetToleranceDegrees"),
    prescribedMaxDegrees: numberField(formData, "prescribedMaxDegrees"),
    maxTorsoDeviationDegrees: numberField(formData, "maxTorsoDeviationDegrees"),
    maxElbowFlexionDegrees: numberField(formData, "maxElbowFlexionDegrees"),
    repetitions: numberField(formData, "repetitions"),
    sets: numberField(formData, "sets"),
    holdDurationMs: numberField(formData, "holdDurationMs"),
    minSpeedDegreesPerSecond: optionalNumberField(formData, "minSpeedDegreesPerSecond"),
    maxSpeedDegreesPerSecond: optionalNumberField(formData, "maxSpeedDegreesPerSecond"),
    rules: [
      { key: "torso_deviation" as const, enabled: checked(formData, "torsoDeviationEnabled") },
      { key: "elbow_flexion" as const, enabled: checked(formData, "elbowFlexionEnabled") },
      { key: "movement_limit" as const, enabled: checked(formData, "movementLimitEnabled") },
      { key: "movement_speed" as const, enabled: checked(formData, "movementSpeedEnabled") },
    ],
  };
  const parsed = exerciseAssignmentInputSchema.safeParse({
    patientId: stringField(formData, "patientId"),
    title: stringField(formData, "title"),
    instructions: stringField(formData, "instructions"),
    patientInstructions: stringField(formData, "patientInstructions"),
    affectedSide: stringField(formData, "affectedSide"),
    constraints,
    referenceMotionId: null,
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Review the exercise and movement limits." };

  try {
    const { data: patient, error: patientError } = await supabase.from("patients").select("id")
      .eq("id", parsed.data.patientId).eq("therapist_id", account.id).maybeSingle();
    if (patientError) return { message: "Kinora could not verify this patient assignment." };
    if (!patient) return { message: "Choose a patient assigned to your therapist account." };

    const now = new Date().toISOString();
    const { data: exercise, error: exerciseError } = await supabase.from("exercises").insert({
      therapist_id: account.id,
      title: parsed.data.title,
      instructions: parsed.data.instructions,
      exercise_type: "shoulder_abduction",
      affected_side: parsed.data.affectedSide,
      camera_view: "front",
      constraints: parsed.data.constraints,
      approved_at: now,
    }).select("id").single();
    if (exerciseError || !exercise) return { message: "Kinora could not save this exercise. Check the values and try again." };

    const { error: prescriptionError } = await supabase.from("prescriptions").insert({
      patient_id: patient.id,
      exercise_id: exercise.id,
      approved_by: account.id,
      constraints: parsed.data.constraints,
      patient_instructions: parsed.data.patientInstructions,
      reference_motion_id: null,
      status: "active",
    });
    if (prescriptionError) {
      await supabase.from("exercises").delete().eq("id", exercise.id).eq("therapist_id", account.id);
      return { message: "The exercise was not assigned. Please review the patient and prescription settings, then try again." };
    }

    revalidatePath("/therapist");
    revalidatePath("/therapist/exercises");
    revalidatePath(`/therapist/patients/${patient.id}`);
    revalidatePath("/patient");
    redirect(`/therapist/patients/${patient.id}`);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
    return { message: "Kinora could not save this prescription. Check your connection and try again." };
  }
}
