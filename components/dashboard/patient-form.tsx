"use client";

import { useActionState } from "react";
import type { FormActionState } from "@/app/therapist/actions";

export function PatientForm({ action, initial, patientId }: { action: (state: FormActionState, formData: FormData) => Promise<FormActionState>; initial?: { displayLabel: string; affectedSide: string; rehabilitationNotes: string }; patientId?: string }) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  return <form action={formAction} className="workflow-form">
    {patientId && <input type="hidden" name="patientId" value={patientId} />}
    <label className="workflow-field">Patient display name<input required minLength={2} maxLength={80} name="displayLabel" defaultValue={initial?.displayLabel ?? ""} autoComplete="off" /></label>
    <label className="workflow-field">Affected side<select name="affectedSide" defaultValue={initial?.affectedSide ?? ""}><option value="">Not recorded</option><option value="left">Left</option><option value="right">Right</option><option value="bilateral">Both sides</option></select></label>
    <label className="workflow-field">Rehabilitation notes<textarea name="rehabilitationNotes" maxLength={2000} rows={5} defaultValue={initial?.rehabilitationNotes ?? ""} aria-describedby="notes-help" /><small id="notes-help">Use concise, relevant care notes. Do not enter unnecessary sensitive information.</small></label>
    {state.message && <p className="form-message" role="alert">{state.message}</p>}
    <button className="auth-submit" disabled={pending} type="submit">{pending ? "Saving…" : initial ? "Save patient details" : "Create patient record"}</button>
  </form>;
}
