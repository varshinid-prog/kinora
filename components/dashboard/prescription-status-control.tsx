"use client";

import { useActionState } from "react";
import type { FormActionState } from "@/app/therapist/actions";
import type { PrescriptionSummary } from "@/lib/services/workflows";

export function PrescriptionStatusControl({ action, patientId, prescription }: {
  action: (state: FormActionState, formData: FormData) => Promise<FormActionState>;
  patientId: string;
  prescription: PrescriptionSummary;
}) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  const options = prescription.status === "active" ? ["paused", "completed", "cancelled"]
    : prescription.status === "paused" ? ["active", "completed", "cancelled"] : [];
  if (!options.length) return <p className="muted-copy">This prescription is {prescription.status}. Create a new assignment to change its instructions.</p>;
  function confirmFinalStatus(event: React.FormEvent<HTMLFormElement>) {
    const nextStatus = new FormData(event.currentTarget).get("status");
    if ((nextStatus === "completed" || nextStatus === "cancelled") && !window.confirm(`Confirm ${nextStatus} for this prescription? Its historical sessions will remain unchanged.`)) event.preventDefault();
  }
  return <form action={formAction} className="prescription-status-form" onSubmit={confirmFinalStatus}>
    <input type="hidden" name="patientId" value={patientId}/>
    <input type="hidden" name="prescriptionId" value={prescription.id}/>
    <label className="workflow-field" htmlFor={`status-${prescription.id}`}>Prescription status
      <select id={`status-${prescription.id}`} name="status" defaultValue={prescription.status}>{[prescription.status, ...options].map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select>
    </label>
    <button className="text-button" type="submit" disabled={pending}>{pending ? "Updating…" : "Update status"}</button>
    {state.message && <p className={state.success ? "save-success" : "form-message"} role={state.success ? "status" : "alert"}>{state.message}</p>}
  </form>;
}
