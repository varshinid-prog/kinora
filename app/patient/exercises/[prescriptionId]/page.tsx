import Link from "next/link";
import { notFound } from "next/navigation";
import { PatientExerciseExperience } from "@/components/patient-session/patient-exercise-experience";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getPatientPrescriptionContext } from "@/lib/services/workflows";

export default async function PatientExercisePage({ params }: { params: Promise<{ prescriptionId: string }> }) {
  const account = await requirePlatformRole("patient");
  if (account.status !== "ready") return <main className="platform-page"><h1>Patient access required</h1></main>;
  const { prescriptionId } = await params;
  const result = await getPatientPrescriptionContext(account.id, prescriptionId);
  if (!result.ok && result.error === "not-found") notFound();
  if (result.ok && (result.value.prescription.exerciseType !== "shoulder_abduction"
      || result.value.prescription.cameraView !== "front" || !result.value.exercise.approvedAt
      || !result.value.prescription.constraints || !["left", "right", "bilateral"].includes(result.value.prescription.affectedSide))) {
    return <main className="platform-page"><PlatformHeader role="patient" displayName={account.displayName}/><section className="platform-state" role="status"><h1>This exercise cannot start here.</h1><p>This live assessment currently supports only clinician-approved front-view shoulder abduction with valid movement constraints. Contact your physiotherapist to review this assignment.</p><Link className="quiet-link" href="/patient">Return to your plan</Link></section></main>;
  }
  return <main className="platform-page"><PlatformHeader role="patient" displayName={account.displayName}/>{!result.ok ? <section className="platform-state" role="alert"><h1>Exercise unavailable</h1><p>Kinora could not load this active assignment.</p><Link className="quiet-link" href="/patient">Return to your plan</Link></section> : <div className="workflow-page session-page"><Link className="quiet-link" href="/patient">← Your plan</Link><p className="eyebrow">LIVE MOVEMENT SESSION · SHOULDER ABDUCTION</p><h1>{result.value.exercise.title}</h1><p className="platform-lede">{result.value.exercise.affectedSide} side · front camera view · therapist-approved plan</p>
      <section className="session-instructions"><div><h2>Your instructions</h2><p>{result.value.instructions || result.value.exercise.instructions}</p></div><div><h2>Prescribed movement</h2><p>{result.value.prescription.constraints.sets} sets × {result.value.prescription.constraints.repetitions} repetitions. Target {result.value.prescription.constraints.targetMinDegrees}–{result.value.prescription.constraints.targetMaxDegrees}°, prescribed maximum {result.value.prescription.constraints.prescribedMaxDegrees}°.</p><p>The prescribed maximum is always monitored. Estimates depend on camera positioning and are not a guaranteed physical cutoff.</p></div></section>
      <aside className="platform-note camera-guidance"><strong>Camera guidance</strong><span>Face the camera at shoulder height. Keep your shoulders, hips and prescribed arm visible. Follow the on-screen tracking guidance and stop if you feel discomfort.</span></aside>
      <PatientExerciseExperience prescription={result.value.prescription} referenceMotion={result.value.referenceMotion} initialProfile={result.value.twinProfile}
        historySnapshot={{ title: result.value.exercise.title, instructions: result.value.exercise.instructions, patientInstructions: result.value.instructions,
          exerciseType: result.value.prescription.exerciseType, affectedSide: result.value.prescription.affectedSide, cameraView: result.value.prescription.cameraView,
          constraints: result.value.prescription.constraints, referenceMotionId: result.value.referenceMotion?.id ?? null }}/>
    </div>}<footer className="platform-footer">SESSION OBSERVATIONS · CLIENT-REPORTED AND NOT CLINICALLY VALIDATED</footer></main>;
}
