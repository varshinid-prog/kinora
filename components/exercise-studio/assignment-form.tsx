"use client";

import { useActionState } from "react";
import type { FormActionState } from "@/app/therapist/actions";

export interface AssignablePatient { id: string; displayName: string; affectedSide: string | null }
const numeric = (name: string, label: string, value: number, min: number, max: number, step = 1) => <label className="workflow-field" key={name}>{label}<input type="number" name={name} required min={min} max={max} step={step} defaultValue={value} /></label>;

export function AssignmentForm({ action, patients }: { action: (state: FormActionState, formData: FormData) => Promise<FormActionState>; patients: AssignablePatient[] }) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  return <form action={formAction} className="workflow-form">
    <fieldset className="form-group"><legend>Assignment</legend>
      <label className="workflow-field">Patient<select required name="patientId" defaultValue=""><option value="" disabled>Select a patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.displayName}{patient.affectedSide ? ` · ${patient.affectedSide}` : ""}</option>)}</select></label>
      <label className="workflow-field">Exercise title<input name="title" required minLength={3} maxLength={120} defaultValue="Shoulder abduction" /></label>
      <label className="workflow-field">Clinical movement instructions<textarea name="instructions" required minLength={8} maxLength={3000} rows={4} defaultValue="Stand upright with the camera in front. Slowly raise the arm out to the side, then lower with control." /></label>
      <label className="workflow-field">Patient instructions<textarea name="patientInstructions" maxLength={3000} rows={4} placeholder="Explain setup, pacing and what to do if discomfort occurs." /></label>
      <label className="workflow-field">Affected side<select name="affectedSide" required defaultValue="right"><option value="left">Left</option><option value="right">Right</option><option value="bilateral">Both sides</option></select></label>
    </fieldset>
    <fieldset className="form-group"><legend>Prescribed range &amp; quality limits</legend><div className="form-grid">
      {numeric("targetMinDegrees", "Target minimum (degrees)", 70, 0, 180)}{numeric("targetMaxDegrees", "Target maximum (degrees)", 100, 0, 180)}{numeric("targetToleranceDegrees", "Target tolerance (degrees)", 10, 0, 45)}{numeric("prescribedMaxDegrees", "Prescribed maximum (degrees)", 120, 0, 180)}{numeric("maxTorsoDeviationDegrees", "Maximum torso deviation (degrees)", 10, 0, 90)}{numeric("maxElbowFlexionDegrees", "Maximum elbow flexion (degrees)", 20, 0, 180)}{numeric("repetitions", "Repetitions per set", 8, 1, 100)}{numeric("sets", "Number of sets", 2, 1, 20)}{numeric("holdDurationMs", "Target hold (milliseconds)", 500, 0, 10000, 100)}
      {numeric("minSpeedDegreesPerSecond", "Minimum speed (degrees/second, optional)", 8, 0, 360)}{numeric("maxSpeedDegreesPerSecond", "Maximum speed (degrees/second, optional)", 90, 1, 360)}
    </div><p className="muted-copy">Disabled rules are still stored with their thresholds and can be enabled by the therapist.</p>
      <div className="rule-list">{[["torsoDeviationEnabled", "Monitor torso deviation"], ["elbowFlexionEnabled", "Monitor elbow flexion"], ["movementLimitEnabled", "Enforce prescribed movement limit"], ["movementSpeedEnabled", "Monitor movement speed"]].map(([name, label]) => <label className="check-field" key={name}><input type="checkbox" name={name} defaultChecked />{label}</label>)}</div>
    </fieldset>
    <aside className="platform-note"><strong>Reference movement capture is not available yet.</strong><span>The movement engine integration is pending. This assignment will be created without a reference recording and will not start a live assessment.</span></aside>
    {state.message && <p className="form-message" role="alert">{state.message}</p>}
    <button className="auth-submit" disabled={pending || !patients.length} type="submit">{pending ? "Creating assignment…" : "Create exercise and assign"}</button>
  </form>;
}
