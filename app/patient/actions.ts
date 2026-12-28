"use server";

import { revalidatePath } from "next/cache";
import { digitalTwinProfileSchema, prescriptionHistorySnapshotSchema, type SessionSummary } from "@/types/contracts";
import { getPlatformAccount } from "@/lib/supabase/account";
import { getServerSupabaseClient } from "@/lib/supabase/server";
import { getPatientPrescriptionContext, toSessionPersistenceRows } from "@/lib/services/workflows";
import { sessionSummarySchema, validatePatientSessionSummary } from "@/lib/services/movement-validation";
import { patientConcernInputSchema } from "@/lib/services/workflow-schemas";
import { normalizePersistedTimestamp, parseDigitalTwinProfile } from "@/lib/services/digital-twin-profile";
import { CALIBRATION_MIN_FRAMES } from "@/lib/twin/calibration";

export type SaveSessionResult = { ok: true; sessionId: string } | { ok: false; message: string };
export interface PatientConcernActionState { message: string; success?: boolean }

export async function savePatientCalibration(value: unknown): Promise<{ ok: true; calibratedAt: string } | { ok: false; message: string }> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "patient") return { ok: false, message: "Your patient session could not be verified. Sign in again." };
  const parsed = digitalTwinProfileSchema.safeParse(value);
  if (!parsed.success) return { ok: false, message: "Calibration profile was invalid and was not saved." };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Calibration saving is not configured. Retry when the platform is available." };
  try {
    const patient = await supabase.from("patients").select("id").eq("profile_id", account.id).maybeSingle();
    if (patient.error || !patient.data) return { ok: false, message: "Your patient record could not be verified." };
    if (parsed.data.patientId !== patient.data.id) return { ok: false, message: "This calibration does not belong to your patient record." };
    if (parsed.data.proportions.sampleCount < CALIBRATION_MIN_FRAMES) return { ok: false, message: "Calibration did not include enough reliable pose samples." };
    const validated = parseDigitalTwinProfile(patient.data.id, parsed.data.proportions, parsed.data.calibratedAt, parsed.data.schemaVersion);
    if (!validated) return { ok: false, message: "Calibration profile was outside the supported range." };
    const { data, error } = await supabase.from("digital_twins").upsert({ patient_id: patient.data.id,
      proportions: validated.proportions, calibrated_at: validated.calibratedAt, schema_version: validated.schemaVersion },
    { onConflict: "patient_id" }).select("patient_id, calibrated_at").maybeSingle();
    const calibratedAt = data?.calibrated_at ? normalizePersistedTimestamp(data.calibrated_at) : null;
    if (error || !data || data.patient_id !== patient.data.id || !calibratedAt) return { ok: false, message: "Kinora could not save calibration. Your pose draft remains on this page; retry when your connection is available." };
    revalidatePath("/patient");
    revalidatePath(`/therapist/patients/${patient.data.id}`);
    revalidatePath("/therapist");
    return { ok: true, calibratedAt };
  } catch {
    return { ok: false, message: "Kinora could not save calibration. Your pose draft remains on this page; retry when your connection is available." };
  }
}

export async function submitPatientConcern(_previous: PatientConcernActionState, formData: FormData): Promise<PatientConcernActionState> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "patient") return { message: "Your patient session could not be verified. Sign in again." };
  const parsed = patientConcernInputSchema.safeParse({ originalText: formData.get("originalText"), sessionId: formData.get("sessionId") ?? "" });
  if (!parsed.success) return { message: parsed.error.issues[0]?.message ?? "Review your concern before sending." };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { message: "Concern reporting is unavailable because the platform is not configured." };
  try {
    const patient = await supabase.from("patients").select("id").eq("profile_id", account.id).maybeSingle();
    if (patient.error || !patient.data) return { message: "Your patient record could not be verified." };
    if (parsed.data.sessionId) {
      const session = await supabase.from("sessions").select("id").eq("id", parsed.data.sessionId).eq("patient_id", patient.data.id).maybeSingle();
      if (session.error || !session.data) return { message: "That session is not available to your account." };
    }
    const { error } = await supabase.from("concerns").insert({ patient_id: patient.data.id, session_id: parsed.data.sessionId,
      original_text: parsed.data.originalText, review_status: "open" });
    if (error) return { message: "Kinora could not send this concern. Try again when your connection is available." };
    revalidatePath("/patient");
    revalidatePath("/therapist");
    revalidatePath("/therapist/concerns");
    revalidatePath(`/therapist/patients/${patient.data.id}`);
    return { message: "Your concern was sent to your assigned therapist.", success: true };
  } catch {
    return { message: "Kinora could not send this concern. Try again when your connection is available." };
  }
}

export async function savePatientSession(value: unknown): Promise<SaveSessionResult> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "patient") return { ok: false, message: "Your patient session could not be verified. Sign in again." };
  const shape = sessionSummarySchema.safeParse(value);
  if (!shape.success) return { ok: false, message: "Session results were invalid and were not saved." };
  const context = await getPatientPrescriptionContext(account.id, shape.data.prescriptionId);
  if (!context.ok) return { ok: false, message: "This active exercise is no longer available to your patient account." };
  const historySnapshot = prescriptionHistorySnapshotSchema.safeParse(shape.data.prescriptionSnapshot ?? {
    title: context.value.exercise.title,
    instructions: context.value.exercise.instructions,
    patientInstructions: context.value.instructions,
    exerciseType: context.value.prescription.exerciseType,
    affectedSide: context.value.prescription.affectedSide,
    cameraView: context.value.prescription.cameraView,
    constraints: context.value.prescription.constraints,
    referenceMotionId: context.value.referenceMotion?.id ?? null,
  });
  if (!historySnapshot.success) return { ok: false, message: "The prescription context for this session could not be verified. The result remains available for retry." };
  const sessionWithSnapshot = { ...shape.data, prescriptionSnapshot: historySnapshot.data };
  const checked = validatePatientSessionSummary(sessionWithSnapshot, context.value.prescription.patientId,
    { ...context.value.prescription, constraints: historySnapshot.data.constraints });
  if (!checked.ok) return { ok: false, message: checked.message };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Session saving is not configured. Your result remains available for retry in this tab." };
  const rows = toSessionPersistenceRows(checked.summary as SessionSummary);
  const { data, error } = await supabase.rpc("save_patient_session_with_snapshot", {
    p_session: rows.session,
    p_repetitions: rows.repetitions,
    p_prescription_snapshot: historySnapshot.data,
  });
  if (error || typeof data !== "string" || data !== checked.summary.id) {
    return { ok: false, message: "Kinora could not save the completed observations. Your result is kept locally for retry." };
  }
  revalidatePath("/patient");
  revalidatePath(`/therapist/patients/${checked.summary.patientId}`);
  revalidatePath("/therapist");
  return { ok: true, sessionId: data };
}
