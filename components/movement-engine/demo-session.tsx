"use client";

import { useState, type FormEvent } from "react";
import type { AffectedSide, ExercisePrescription, SessionSummary } from "@/types/contracts";
import { validateAbductionPrescription } from "@/lib/biomechanics/abduction-session";
import { LiveExerciseSession } from "./live-exercise-session";
import styles from "./demo-session.module.css";

export function DemoMovementSession() {
  const [plan, setPlan] = useState<ExercisePrescription | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [error, setError] = useState("");
  function configure(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const number = (name: string) => Number(fields.get(name));
    const next: ExercisePrescription = {
      id: "demo-prescription", patientId: "demo-patient", approvedBy: "demo-therapist",
      approvedAt: "2026-01-01T00:00:00.000Z", exerciseType: "shoulder_abduction",
      affectedSide: fields.get("side") as AffectedSide, cameraView: "front",
      constraints: {
        targetMinDegrees: number("targetMin"), targetMaxDegrees: number("targetMax"),
        targetToleranceDegrees: 5, prescribedMaxDegrees: number("max"),
        maxTorsoDeviationDegrees: number("torso"), maxElbowFlexionDegrees: number("elbow"),
        repetitions: number("reps"), sets: number("sets"), holdDurationMs: number("hold"),
        rules: [{ key: "torso_deviation", enabled: true }, { key: "elbow_flexion", enabled: true },
          { key: "movement_limit", enabled: true }, { key: "movement_speed", enabled: false }],
      },
    };
    const problem = validateAbductionPrescription(next);
    if (problem) { setError(problem); return; }
    setError("");
    setPlan(next);
  }
  if (plan) return <div>
    <p className={styles.notice}>Synthetic test prescription — not a clinical instruction.</p>
    <LiveExerciseSession prescription={plan} onSessionComplete={setSummary} />
    {summary && <div className={styles.result}>
      <button type="button" onClick={() => { setPlan(null); setSummary(null); }} className={styles.button}>Configure another test</button>
      <details><summary>Inspect typed session output</summary><pre>{JSON.stringify(summary, null, 2)}</pre></details>
    </div>}
  </div>;
  const field = (name: string, label: string, initial: number, min: number, max: number) =>
    <label key={name}>{label}<input type="number" name={name} defaultValue={initial} min={min} max={max} required /></label>;
  return <form onSubmit={configure} className={styles.form}>
    <h2>Configure a synthetic test prescription</h2>
    <p className={styles.notice}>For development testing only. These values are not personalised treatment recommendations.</p>
    <div className={styles.fields}>
      <label>Anatomical side<select name="side" defaultValue="left"><option value="left">Left</option><option value="right">Right</option><option value="bilateral">Both arms together</option></select></label>
      {field("targetMin", "Target minimum (°)", 60, 0, 180)}
      {field("targetMax", "Target maximum (°)", 90, 10, 180)}
      {field("max", "Prescribed maximum (°)", 110, 10, 180)}
      {field("torso", "Torso limit (°)", 10, 0, 90)}
      {field("elbow", "Elbow flexion limit (°)", 20, 0, 180)}
      {field("reps", "Repetitions per set", 3, 1, 100)}
      {field("sets", "Sets", 1, 1, 20)}
      {field("hold", "Hold duration (ms)", 500, 0, 10000)}
    </div>
    <p className={styles.notice}>Target tolerance: 5°. Speed rule disabled in this fixture.</p>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <button type="submit" className={styles.button}>Load test plan</button>
  </form>;
}
