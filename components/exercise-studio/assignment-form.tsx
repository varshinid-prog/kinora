"use client";

import { useActionState, useState } from "react";
import type { FormActionState } from "@/app/therapist/actions";
import { MotionRecorder, ReferenceMotionPlayer } from "@/components/movement-engine";
import { assignmentButtonState } from "@/lib/services/assignment-button-state";
import type { AffectedSide, MovementIntegrationError, ReferenceMotion } from "@/types/contracts";

export interface AssignablePatient { id: string; displayName: string; affectedSide: string | null }
const numeric = (name: string, label: string, value: number, min: number, max: number, step = 1, required = true, error?: string) => <label className="workflow-field" key={name}>{label}<input id={`assign-${name}`} type="number" name={name} required={required} min={min} max={max} step={step} defaultValue={value} aria-invalid={!!error} aria-describedby={error ? `assign-${name}-error` : undefined}/>{error && <small id={`assign-${name}-error`} className="field-error">{error}</small>}</label>;

export function AssignmentForm({ action, patients }: { action: (state: FormActionState, formData: FormData) => Promise<FormActionState>; patients: AssignablePatient[] }) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  const [side, setSide] = useState<AffectedSide>("right");
  const [reference, setReference] = useState<ReferenceMotion | null>(null);
  const [captureError, setCaptureError] = useState<MovementIntegrationError | null>(null);
  const submitState = assignmentButtonState({ pending, patientCount: patients.length, hasReference: !!reference });
  const fieldError = (name: string) => state.errors?.[name];
  return <form action={formAction} className="workflow-form" aria-busy={pending}>
    {reference && <input type="hidden" name="referenceMotion" value={JSON.stringify(reference)} />}
    <fieldset className="form-group"><legend>Assignment</legend>
      <label className="workflow-field">Patient<select required name="patientId" defaultValue="" aria-invalid={!!fieldError("patientId")} aria-describedby={fieldError("patientId") ? "assignment-patient-error" : undefined}><option value="" disabled>Select a patient</option>{patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.displayName}{patient.affectedSide ? ` · ${patient.affectedSide}` : ""}</option>)}</select>{fieldError("patientId") && <small id="assignment-patient-error" className="field-error">{fieldError("patientId")}</small>}</label>
      <label className="workflow-field">Exercise title<input name="title" required minLength={3} maxLength={120} defaultValue="Shoulder abduction" aria-invalid={!!fieldError("title")} aria-describedby={fieldError("title") ? "assignment-title-error" : undefined} />{fieldError("title") && <small id="assignment-title-error" className="field-error">{fieldError("title")}</small>}</label>
      <label className="workflow-field">Clinical movement instructions<textarea name="instructions" required minLength={8} maxLength={3000} rows={4} defaultValue="Stand upright with the camera in front. Slowly raise the arm out to the side, then lower with control." aria-invalid={!!fieldError("instructions")} aria-describedby={fieldError("instructions") ? "assignment-instructions-error" : undefined} />{fieldError("instructions") && <small id="assignment-instructions-error" className="field-error">{fieldError("instructions")}</small>}</label>
      <label className="workflow-field">Patient instructions<textarea name="patientInstructions" maxLength={3000} rows={4} placeholder="Explain setup, pacing and what to do if discomfort occurs." /></label>
      <label className="workflow-field">Affected side<select name="affectedSide" required value={side} onChange={(event) => { setSide(event.target.value as AffectedSide); setReference(null); setCaptureError(null); }}><option value="left">Left</option><option value="right">Right</option><option value="bilateral">Both sides</option></select></label>
    </fieldset>
    <fieldset className="form-group"><legend>Therapist reference</legend><p className="muted-copy">Record one demonstration repetition for this side. Only selected skeletal points are kept in memory; video is never recorded or uploaded.</p>
      {reference ? <><p className="auth-notice" role="status">Reference accepted for review. It will be saved with this exercise and patient assignment.</p><ReferenceMotionPlayer motion={reference}/><button className="text-button" type="button" onClick={() => { setReference(null); setCaptureError(null); }}>Record a replacement</button></> : <MotionRecorder key={side} exerciseType="shoulder_abduction" affectedSide={side} onRecordingComplete={(motion) => { setReference(motion); setCaptureError(null); }} onError={setCaptureError}/>}
      {captureError && <p className="form-message" role="alert">{captureError.message}</p>}
    </fieldset>
    <fieldset className="form-group"><legend>Prescribed range &amp; quality limits</legend><div className="form-grid">
      {numeric("targetMinDegrees", "Target minimum (degrees)", 70, 0, 180, 1, true, fieldError("targetMinDegrees"))}{numeric("targetMaxDegrees", "Target maximum (degrees)", 100, 0, 180, 1, true, fieldError("targetMaxDegrees"))}{numeric("targetToleranceDegrees", "Target tolerance (degrees)", 10, 0, 45, 1, true, fieldError("targetToleranceDegrees"))}{numeric("prescribedMaxDegrees", "Prescribed maximum (degrees)", 120, 0, 180, 1, true, fieldError("prescribedMaxDegrees"))}{numeric("maxTorsoDeviationDegrees", "Maximum torso deviation (degrees)", 10, 0, 90, 1, true, fieldError("maxTorsoDeviationDegrees"))}{numeric("maxElbowFlexionDegrees", "Maximum elbow flexion (degrees)", 20, 0, 180, 1, true, fieldError("maxElbowFlexionDegrees"))}{numeric("repetitions", "Repetitions per set", 8, 1, 100, 1, true, fieldError("repetitions"))}{numeric("sets", "Number of sets", 2, 1, 20, 1, true, fieldError("sets"))}{numeric("holdDurationMs", "Target hold (milliseconds)", 500, 0, 10000, 100, true, fieldError("holdDurationMs"))}
      {numeric("minSpeedDegreesPerSecond", "Minimum speed (degrees/second, optional)", 8, 0, 360, 1, false, fieldError("minSpeedDegreesPerSecond"))}{numeric("maxSpeedDegreesPerSecond", "Maximum speed (degrees/second, optional)", 90, 1, 360, 1, false, fieldError("maxSpeedDegreesPerSecond"))}{numeric("movementLimitDegrees", "Additional movement limit (degrees)", 110, 1, 180, 1, false, fieldError("movementLimitDegrees"))}
    </div><p className="muted-copy">The prescribed maximum is always monitored. The optional additional movement limit can set a lower threshold; the camera estimate is not a guaranteed physical cutoff.</p>
      <div className="rule-list">{[["torsoDeviationEnabled", "Monitor torso deviation"], ["elbowFlexionEnabled", "Monitor elbow flexion"], ["movementLimitEnabled", "Apply additional movement limit"], ["movementSpeedEnabled", "Monitor movement speed"]].map(([name, label]) => <label className="check-field" key={name}><input type="checkbox" name={name} defaultChecked />{label}</label>)}</div>
    </fieldset>
    <aside className="platform-note"><strong>Review before assigning.</strong><span>The saved 2D pose sequence is available to the patient. With a valid calibration, Kinora retargets it to relative proportions, aligns the live visual target by movement phase and clamps guidance to this prescription. It does not calculate a numeric similarity score or clinical measurement.</span></aside>
    {pending && <p className="muted-copy" role="status" aria-live="polite">Saving the reference and assignment. If the service does not respond within 8 seconds, this form will keep the accepted reference available for retry.</p>}
    {state.message && <p className="form-message" role="alert">{state.message}</p>}
    {submitState.reason === "patient" && <p id="assignment-submit-hint" className="field-error" role="status">Add a patient record before creating an assignment.</p>}
    {submitState.reason === "reference" && <p id="assignment-submit-hint" className="muted-copy" role="status">Record and accept a reference repetition to enable this new assignment.</p>}
    <button className="auth-submit" aria-busy={submitState.busy} aria-describedby={submitState.reason === "patient" || submitState.reason === "reference" ? "assignment-submit-hint" : undefined} disabled={submitState.disabled} type="submit">{submitState.busy ? "Saving reference and assignment…" : "Save reference and assign exercise"}</button>
  </form>;
}
