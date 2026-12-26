"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPlatformAccount } from "@/lib/supabase/account";
import { getServerSupabaseClient } from "@/lib/supabase/server";
import { exerciseAssignmentInputSchema, prescriptionStatusInputSchema, therapistConcernReviewSchema, therapistPatientInputSchema } from "@/lib/services/workflow-schemas";
import { validateReferenceForAssignment } from "@/lib/services/movement-validation";
import { AssignmentSaveTimeoutError, withAssignmentSaveTimeout } from "@/lib/services/assignment-timeout";

export interface FormActionState {
  message: string;
  success?: boolean;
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
  try {
    return await withAssignmentSaveTimeout(async (signal) => createExerciseAndAssignBeforeDeadline(formData, signal));
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
    if (error instanceof AssignmentSaveTimeoutError) return {
      message: "Saving took too long. Your accepted reference is still available on this page. Check your connection and retry; the same reference will not create a duplicate assignment.",
    };
    console.error("Kinora assignment request failed before completion.");
    return { message: "Kinora could not complete this assignment. Your accepted reference is still available on this page; review the settings and retry." };
  }
}

async function createExerciseAndAssignBeforeDeadline(formData: FormData, signal: AbortSignal): Promise<FormActionState> {
  const account = await getPlatformAccount();
  if (signal.aborted) throw new AssignmentSaveTimeoutError();
  if (account.status !== "ready" || account.role !== "therapist") return { message: "Your therapist session could not be verified. Sign in again." };
  const supabase = await getServerSupabaseClient();
  if (signal.aborted) throw new AssignmentSaveTimeoutError();
  if (!supabase) return { message: "Prescriptions are unavailable because the platform is not configured." };

  let untrustedReference: unknown;
  try {
    untrustedReference = JSON.parse(stringField(formData, "referenceMotion"));
  } catch {
    return { message: "Record and accept one reference repetition before saving this assignment." };
  }

  const movementLimitEnabled = checked(formData, "movementLimitEnabled");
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
      { key: "movement_limit" as const, enabled: movementLimitEnabled, thresholdDegrees: movementLimitEnabled ? numberField(formData, "movementLimitDegrees") : undefined },
      { key: "movement_speed" as const, enabled: checked(formData, "movementSpeedEnabled") },
    ],
  };
  const requestedSide = stringField(formData, "affectedSide");
  const referenceCheck = validateReferenceForAssignment(untrustedReference, requestedSide);
  if (!referenceCheck.ok) return { message: `Reference recording rejected: ${referenceCheck.message}` };
  const parsed = exerciseAssignmentInputSchema.safeParse({
    patientId: stringField(formData, "patientId"),
    title: stringField(formData, "title"),
    instructions: stringField(formData, "instructions"),
    patientInstructions: stringField(formData, "patientInstructions"),
    affectedSide: stringField(formData, "affectedSide"),
    constraints,
    referenceMotionId: referenceCheck.motion.id,
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Review the exercise and movement limits." };

  try {
    const { data, error } = await supabase.rpc("create_shoulder_abduction_assignment", {
      p_patient_id: parsed.data.patientId,
      p_title: parsed.data.title,
      p_instructions: parsed.data.instructions,
      p_patient_instructions: parsed.data.patientInstructions,
      p_affected_side: parsed.data.affectedSide,
      p_constraints: parsed.data.constraints,
      p_reference: referenceCheck.motion,
    }).abortSignal(signal);
    if (signal.aborted) throw new AssignmentSaveTimeoutError();
    if (error) {
      console.error("Kinora assignment RPC failed.", { code: error.code || "unknown" });
      if (error.code === "23505") return { message: "This reference is already assigned. Return to the patient record to check the saved assignment, or record a new reference." };
      if (error.code === "42501") return { message: "Your therapist session or patient assignment changed. Refresh this page and confirm the patient before trying again." };
      return { message: "Kinora could not save this exercise and assignment. Your accepted reference is still available on this page; review the settings and retry." };
    }
    if (!data?.length) return { message: "Kinora did not confirm the assignment. Your accepted reference is still available on this page; retry to check the same reference safely." };
    const assignment = data[0] as { exercise_id: string; prescription_id: string };

    if (signal.aborted) throw new AssignmentSaveTimeoutError();
    revalidatePath("/therapist");
    revalidatePath("/therapist/exercises");
    revalidatePath(`/therapist/patients/${parsed.data.patientId}`);
    revalidatePath("/patient");
    redirect(`/therapist/patients/${parsed.data.patientId}?assignment=${assignment.prescription_id}`);
  } catch (error) {
    if (signal.aborted) throw new AssignmentSaveTimeoutError();
    if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) throw error;
    return { message: "Kinora could not save this prescription. Check your connection and try again." };
  }
}

export async function reviewPatientConcern(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "therapist") return { message: "Your therapist session could not be verified. Sign in again." };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { message: "Concern review is unavailable because the platform is not configured." };
  const parsed = therapistConcernReviewSchema.safeParse({ concernId: stringField(formData, "concernId"), response: stringField(formData, "response") });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Review the response before saving." };
  try {
    const { data, error } = await supabase.from("concerns").update({
      review_status: "reviewed",
      reviewed_at: new Date().toISOString(),
      therapist_response: parsed.data.response || null,
    }).eq("id", parsed.data.concernId).select("patient_id").maybeSingle();
    if (error || !data) return { message: "This concern is unavailable to your therapist account." };
    revalidatePath("/therapist");
    revalidatePath("/therapist/concerns");
    revalidatePath("/patient");
    revalidatePath(`/therapist/patients/${data.patient_id}`);
    return { message: "Concern marked reviewed.", success: true };
  } catch {
    return { message: "Kinora could not save this review. Try again." };
  }
}

export async function setPrescriptionStatus(_previous: FormActionState, formData: FormData): Promise<FormActionState> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "therapist") return { message: "Your therapist session could not be verified. Sign in again." };
  const parsed = prescriptionStatusInputSchema.safeParse({
    patientId: stringField(formData, "patientId"),
    prescriptionId: stringField(formData, "prescriptionId"),
    status: stringField(formData, "status"),
  });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Select a valid prescription status." };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { message: "Prescription status is unavailable because the platform is not configured." };
  try {
    const { data: current, error: readError } = await supabase.from("prescriptions").select("id, status")
      .eq("id", parsed.data.prescriptionId).eq("patient_id", parsed.data.patientId).maybeSingle();
    if (readError || !current) return { message: "This prescription is unavailable to your therapist account." };
    if (current.status === parsed.data.status) return { message: "Prescription status is unchanged." };
    const transitions: Record<string, string[]> = {
      active: ["paused", "completed", "cancelled"],
      paused: ["active", "completed", "cancelled"],
      completed: [],
      cancelled: [],
    };
    if (!transitions[current.status]?.includes(parsed.data.status)) return { message: "Completed or cancelled prescriptions cannot be restarted. Create a new assignment instead." };
    const { data, error } = await supabase.from("prescriptions").update({ status: parsed.data.status })
      .eq("id", parsed.data.prescriptionId).eq("patient_id", parsed.data.patientId).select("id").maybeSingle();
    if (error || !data) return { message: "Kinora could not update this prescription. Check the connection and try again." };
    revalidatePath("/therapist");
    revalidatePath("/therapist/patients");
    revalidatePath(`/therapist/patients/${parsed.data.patientId}`);
    revalidatePath("/patient");
    return { message: "Prescription status updated.", success: true };
  } catch {
    return { message: "Kinora could not update this prescription. Check the connection and try again." };
  }
}
