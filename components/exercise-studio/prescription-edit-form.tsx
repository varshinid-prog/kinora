"use client";

import { useActionState, useState } from "react";
import type { FormActionState } from "@/app/therapist/actions";
import type { ExerciseConstraints } from "@/types/contracts";

const fields = [
  ["targetMinDegrees", "Target minimum (degrees)", 0, 180, 1],
  ["targetMaxDegrees", "Target maximum (degrees)", 10, 180, 1],
  ["targetToleranceDegrees", "Target tolerance (degrees)", 0, 45, 1],
  ["prescribedMaxDegrees", "Prescribed maximum (degrees)", 0, 180, 1],
  ["maxTorsoDeviationDegrees", "Maximum torso deviation (degrees)", 0, 90, 1],
  ["maxElbowFlexionDegrees", "Maximum elbow flexion (degrees)", 0, 180, 1],
  ["repetitions", "Repetitions per set", 1, 100, 1],
  ["sets", "Number of sets", 1, 20, 1],
  ["holdDurationMs", "Target hold (milliseconds)", 0, 10000, 100],
  ["minSpeedDegreesPerSecond", "Minimum movement speed (degrees/second, optional)", 0, 360, 1],
  ["maxSpeedDegreesPerSecond", "Maximum movement speed (degrees/second, optional)", 1, 360, 1],
  ["movementLimitDegrees", "Additional movement limit (degrees, optional)", 1, 180, 1],
] as const;

export function PrescriptionEditForm({
  action,
  patientId,
  prescriptionId,
  title,
  instructions,
  patientInstructions,
  constraints,
}: {
  action: (state: FormActionState, formData: FormData) => Promise<FormActionState>;
  patientId: string;
  prescriptionId: string;
  title: string;
  instructions: string;
  patientInstructions: string;
  constraints: ExerciseConstraints;
}) {
  const [state, formAction, pending] = useActionState(action, { message: "" });
  const [dose, setDose] = useState({ repetitions: constraints.repetitions, sets: constraints.sets });
  const enabled = new Set(constraints.rules.filter((rule) => rule.enabled).map((rule) => rule.key));
  const movementLimit = constraints.rules.find((rule) => rule.key === "movement_limit")?.thresholdDegrees;
  const fieldError = (name: string) => state.errors?.[name];
  const descriptions = new Map([
    ["targetMinDegrees", "edit-target-min-error"], ["targetMaxDegrees", "edit-target-max-error"],
    ["targetToleranceDegrees", "edit-target-tolerance-error"], ["prescribedMaxDegrees", "edit-prescribed-max-error"],
    ["maxTorsoDeviationDegrees", "edit-torso-error"], ["maxElbowFlexionDegrees", "edit-elbow-error"],
    ["repetitions", "edit-repetitions-error"], ["sets", "edit-sets-error"], ["holdDurationMs", "edit-hold-error"],
    ["minSpeedDegreesPerSecond", "edit-min-speed-error"], ["maxSpeedDegreesPerSecond", "edit-max-speed-error"],
    ["movementLimitDegrees", "edit-movement-limit-error"], ["title", "edit-title-error"], ["instructions", "edit-instructions-error"],
    ["patientInstructions", "edit-patient-instructions-error"],
  ]);
  return <form action={formAction} className="workflow-form" aria-busy={pending}>
    <input type="hidden" name="patientId" value={patientId}/>
    <input type="hidden" name="prescriptionId" value={prescriptionId}/>
    <fieldset className="form-group"><legend>Exercise instructions</legend>
      <label className="workflow-field">Exercise title<input name="title" required minLength={3} maxLength={120} defaultValue={title} aria-invalid={!!fieldError("title")} aria-describedby={fieldError("title") ? descriptions.get("title") : undefined}/>{fieldError("title") && <small id={descriptions.get("title")} className="field-error">{fieldError("title")}</small>}</label>
      <label className="workflow-field">Clinical movement instructions<textarea name="instructions" required minLength={8} maxLength={3000} rows={4} defaultValue={instructions} aria-invalid={!!fieldError("instructions")} aria-describedby={fieldError("instructions") ? descriptions.get("instructions") : undefined}/>{fieldError("instructions") && <small id={descriptions.get("instructions")} className="field-error">{fieldError("instructions")}</small>}</label>
      <label className="workflow-field">Patient instructions<textarea name="patientInstructions" maxLength={3000} rows={4} defaultValue={patientInstructions} aria-invalid={!!fieldError("patientInstructions")} aria-describedby={fieldError("patientInstructions") ? descriptions.get("patientInstructions") : undefined}/>{fieldError("patientInstructions") && <small id={descriptions.get("patientInstructions")} className="field-error">{fieldError("patientInstructions")}</small>}</label>
    </fieldset>
    <fieldset className="form-group"><legend>Prescribed range and quality limits</legend><div className="form-grid">
      {fields.map(([name, label, min, max, step]) => {
        const optional = name === "minSpeedDegreesPerSecond" || name === "maxSpeedDegreesPerSecond" || name === "movementLimitDegrees";
        const value = name === "movementLimitDegrees" ? movementLimit : constraints[name as keyof ExerciseConstraints];
        const shown = typeof value === "number" ? value : "";
        const error = fieldError(name);
        const id = descriptions.get(name);
        return <label className="workflow-field" key={name}>{label}<input id={`edit-${name}`} type="number" name={name} required={!optional} min={min} max={max} step={step} defaultValue={shown} aria-invalid={!!error} aria-describedby={error ? id : undefined}
          onChange={name === "repetitions" || name === "sets" ? (event) => {
            const parsed = Number(event.currentTarget.value);
            if (Number.isInteger(parsed) && parsed >= 0) setDose((current) => ({ ...current, [name]: parsed }));
          } : undefined}/>{error && <small id={id} className="field-error">{error}</small>}</label>;
      })}
    </div>
    <p className="muted-copy">Updated plan total: <strong>{dose.sets * dose.repetitions} repetitions</strong> ({dose.sets} sets × {dose.repetitions} per set).</p>
    <p className="muted-copy">The prescribed maximum remains enforced. The additional movement limit can only reduce that ceiling.</p>
    <div className="rule-list">
      {([["torsoDeviationEnabled", "torso_deviation", "Monitor torso deviation"], ["elbowFlexionEnabled", "elbow_flexion", "Monitor elbow flexion"], ["movementLimitEnabled", "movement_limit", "Apply additional movement limit"], ["movementSpeedEnabled", "movement_speed", "Monitor movement speed"]] as const).map(([name, key, label]) =>
        <label className="check-field" key={key}><input type="checkbox" name={name} defaultChecked={enabled.has(key)}/>{label}</label>)}
    </div>
    {fieldError("rules") && <p className="field-error" role="alert">{fieldError("rules")}</p>}
    </fieldset>
    {state.message && <p className="form-message" role="alert">{state.message}</p>}
    <button className="auth-submit" type="submit" disabled={pending} aria-busy={pending}>{pending ? "Saving changes…" : "Save changes"}</button>
  </form>;
}
