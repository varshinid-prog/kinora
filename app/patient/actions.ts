"use server";

import { revalidatePath } from "next/cache";
import type { SessionSummary } from "@/types/contracts";
import { getPlatformAccount } from "@/lib/supabase/account";
import { getServerSupabaseClient } from "@/lib/supabase/server";
import { getPatientPrescriptionContext, toSessionPersistenceRows } from "@/lib/services/workflows";
import { sessionSummarySchema, validatePatientSessionSummary } from "@/lib/services/movement-validation";

export type SaveSessionResult = { ok: true; sessionId: string } | { ok: false; message: string };

export async function savePatientSession(value: unknown): Promise<SaveSessionResult> {
  const account = await getPlatformAccount();
  if (account.status !== "ready" || account.role !== "patient") return { ok: false, message: "Your patient session could not be verified. Sign in again." };
  const shape = sessionSummarySchema.safeParse(value);
  if (!shape.success) return { ok: false, message: "Session results were invalid and were not saved." };
  const context = await getPatientPrescriptionContext(account.id, shape.data.prescriptionId);
  if (!context.ok) return { ok: false, message: "This active exercise is no longer available to your patient account." };
  const checked = validatePatientSessionSummary(shape.data, context.value.prescription.patientId, context.value.prescription);
  if (!checked.ok) return { ok: false, message: checked.message };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, message: "Session saving is not configured. Your result remains available for retry in this tab." };
  const rows = toSessionPersistenceRows(checked.summary as SessionSummary);
  const { data, error } = await supabase.rpc("save_patient_session_summary", {
    p_session: rows.session,
    p_repetitions: rows.repetitions,
  });
  if (error || typeof data !== "string" || data !== checked.summary.id) {
    return { ok: false, message: "Kinora could not save the completed observations. Your result is kept locally for retry." };
  }
  revalidatePath("/patient");
  revalidatePath(`/therapist/patients/${checked.summary.patientId}`);
  revalidatePath("/therapist");
  return { ok: true, sessionId: data };
}
