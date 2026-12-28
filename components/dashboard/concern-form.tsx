"use client";

import { useActionState, useEffect, useRef } from "react";
import type { SessionActivity } from "@/lib/services/workflows";
import type { PatientConcernActionState } from "@/app/patient/actions";

export function ConcernForm({ action, sessions }: { action: (state: PatientConcernActionState, formData: FormData) => Promise<PatientConcernActionState>; sessions: SessionActivity[] }) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.success) form.current?.reset(); }, [state.success, state.message]);
  return <form ref={form} action={formAction} className="workflow-form concern-form">
    <label className="workflow-field" htmlFor="concern-report">What would you like your physiotherapist to know?
      <textarea id="concern-report" name="originalText" required minLength={8} maxLength={5000} rows={5} aria-describedby="concern-help" placeholder="Describe discomfort, exercise difficulty, or another observation in your own words." />
      <small id="concern-help">Your original report is shared with your assigned physiotherapist and kept with your private account.</small>
    </label>
    <label className="workflow-field" htmlFor="concern-session">Related session <span className="muted-copy">(optional)</span>
      <select id="concern-session" name="sessionId" defaultValue=""><option value="">No specific session</option>{sessions.map((session) => <option key={session.id} value={session.id}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(session.startedAt))}{session.exerciseTitle ? ` · ${session.exerciseTitle}` : ""}</option>)}</select>
    </label>
    <aside className="platform-note emergency-note"><strong>Not monitored for emergencies</strong><span>Kinora concerns are not monitored continuously. If you need urgent help, contact your local emergency service or care team directly.</span></aside>
    {state.message && <p className={state.success ? "save-success" : "form-message"} role={state.success ? "status" : "alert"}>{state.message}</p>}
    <button className="auth-submit" type="submit" disabled={pending}>{pending ? "Sending concern…" : "Send to my physiotherapist"}</button>
  </form>;
}
