"use client";

import { useActionState, useState } from "react";
import type { FormActionState } from "@/app/therapist/actions";
import { MotionRecorder, ReferenceMotionPlayer } from "@/components/movement-engine";
import type { AffectedSide, MovementIntegrationError, ReferenceMotion } from "@/types/contracts";

export function ReferenceReplacementForm({
  action, patientId, prescriptionId, affectedSide,
}: {
  action: (state: FormActionState, formData: FormData) => Promise<FormActionState>;
  patientId: string;
  prescriptionId: string;
  affectedSide: AffectedSide;
}) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  const [reference, setReference] = useState<ReferenceMotion | null>(null);
  const [captureError, setCaptureError] = useState<MovementIntegrationError | null>(null);
  return <form action={formAction} className="workflow-form" aria-busy={pending}>
    <input type="hidden" name="patientId" value={patientId}/>
    <input type="hidden" name="prescriptionId" value={prescriptionId}/>
    <input type="hidden" name="affectedSide" value={affectedSide}/>
    {reference && <input type="hidden" name="referenceMotion" value={JSON.stringify(reference)}/>}
    <fieldset className="form-group"><legend>New therapist reference</legend>
      <p className="muted-copy">This replaces the reference attached to the active prescription. Existing session snapshots keep the reference they started with.</p>
      {reference ? <><p className="auth-notice" role="status">Replacement reference accepted for review.</p><ReferenceMotionPlayer motion={reference}/><button className="text-button" type="button" onClick={() => { setReference(null); setCaptureError(null); }}>Record another replacement</button></>
        : <MotionRecorder key={affectedSide} exerciseType="shoulder_abduction" affectedSide={affectedSide} onRecordingComplete={(motion) => { setReference(motion); setCaptureError(null); }} onError={setCaptureError}/ >}
      {captureError && <p className="form-message" role="alert">{captureError.message}</p>}
    </fieldset>
    {state.message && <p className="form-message" role="alert">{state.message}</p>}
    {!reference && <p className="muted-copy" role="status">Record and accept a new reference to enable replacement.</p>}
    <button className="auth-submit" type="submit" disabled={pending || !reference} aria-busy={pending}>{pending ? "Replacing reference…" : "Replace reference recording"}</button>
  </form>;
}
