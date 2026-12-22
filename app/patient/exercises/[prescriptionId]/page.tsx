import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getPatientPrescriptionContext } from "@/lib/services/workflows";

export default async function PatientExercisePage({ params }: { params: Promise<{ prescriptionId: string }> }) {
  const account = await requirePlatformRole("patient");
  if (account.status !== "ready") return <main className="platform-page"><h1>Patient access required</h1></main>;
  const { prescriptionId } = await params;
  const result = await getPatientPrescriptionContext(account.id, prescriptionId);
  if (!result.ok && result.error === "not-found") notFound();
  return <main className="platform-page"><PlatformHeader role="patient" displayName={account.displayName}/>{!result.ok ? <section className="platform-state" role="alert"><h1>Exercise unavailable</h1><p>Kinora could not load this exercise assignment.</p><Link className="quiet-link" href="/patient">Return to your plan</Link></section> : <div className="workflow-page"><Link className="quiet-link" href="/patient">← Your plan</Link><p className="eyebrow">EXERCISE DETAILS</p><h1>{result.value.exercise.title}</h1><p className="platform-lede">{result.value.exercise.affectedSide} side · {result.value.exercise.exerciseType.replaceAll("_", " ")}</p><section className="workspace-section"><h2>Your instructions</h2><p>{result.value.instructions || result.value.exercise.instructions}</p></section>{result.value.prescription.constraints && <section className="workspace-section"><h2>Movement plan</h2><p>{result.value.prescription.constraints.sets} sets of {result.value.prescription.constraints.repetitions} repetitions. Target range {result.value.prescription.constraints.targetMinDegrees}–{result.value.prescription.constraints.targetMaxDegrees} degrees, up to {result.value.prescription.constraints.prescribedMaxDegrees} degrees.</p><p>Move at a comfortable pace and stop if you feel pain or discomfort. Contact your physiotherapist if you have concerns.</p></section>}<aside className="platform-note"><strong>Live assessment is not available yet.</strong><span>Camera capture and movement scoring will appear after the shared movement engine integration is complete.</span></aside></div>}<footer className="platform-footer">EXERCISE PLAN · FOLLOW YOUR PHYSIOTHERAPIST’S GUIDANCE</footer></main>;
}
