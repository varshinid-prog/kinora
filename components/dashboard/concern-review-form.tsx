"use client";

import { useActionState } from "react";
import type { FormActionState } from "@/app/therapist/actions";

export function ConcernReviewForm({ action, concernId, initialResponse }: {
  action: (state: FormActionState, formData: FormData) => Promise<FormActionState>;
  concernId: string;
  initialResponse?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  return <form action={formAction} className="concern-review-form">
    <input type="hidden" name="concernId" value={concernId}/>
    <label className="workflow-field" htmlFor={`response-${concernId}`}>Response for the patient <span className="muted-copy">(optional)</span>
      <textarea id={`response-${concernId}`} name="response" maxLength={2000} rows={3} defaultValue={initialResponse ?? ""} aria-describedby={`response-help-${concernId}`}/>
      <small id={`response-help-${concernId}`}>This records your response and marks the concern reviewed. It does not change the exercise prescription.</small>
    </label>
    {state.message && <p className={state.success ? "save-success" : "form-message"} role={state.success ? "status" : "alert"}>{state.message}</p>}
    <button className="text-button" type="submit" disabled={pending}>{pending ? "Saving review…" : "Mark reviewed and save response"}</button>
  </form>;
}
