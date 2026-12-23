import Link from "next/link";
import { PlatformHeader } from "@/components/ui/platform-header";
import { PlatformAccessState } from "@/components/ui/platform-access-state";
import { SessionReview } from "@/components/dashboard/session-review";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getPatientPortal } from "@/lib/services/workflows";

export default async function PatientWorkspace() {
  const account = await requirePlatformRole("patient");
  if (account.status !== "ready") return <main className="platform-page"><PlatformAccessState state={account} retryPath="/patient"/></main>;
  const result = await getPatientPortal(account.id);
  return <main className="platform-page"><PlatformHeader role="patient" displayName={account.displayName}/><section className="workspace-heading"><div><p className="eyebrow">KINORA · YOUR WORKSPACE</p><h1>Movement, at a pace guided by your physiotherapist.</h1><p className="platform-lede">Your approved exercise instructions and session observations.</p></div></section>
    {!result.ok ? <section className="platform-state" role="alert"><h2>Workspace unavailable</h2><p>Kinora could not load your exercise plan. Please retry.</p><Link className="quiet-link" href="/patient">Retry</Link></section> : !result.value.patient ? <section className="empty-inline"><h2>Your account is not linked to a patient record yet.</h2><p>Please contact your physiotherapist or Kinora administrator. Your account is secure and no patient information is exposed.</p></section> : <>
      <section className="metric-strip patient-metrics" aria-label="Your movement profile"><div><span>Active exercises</span><strong>{result.value.prescriptions.length}</strong></div><div><span>Calibration</span><strong>{result.value.patient.calibrationDate ? "Recorded" : "Unavailable"}</strong></div><div><span>Recent sessions</span><strong>{result.value.sessions.length}</strong></div></section>
      <section className="workspace-section"><div className="section-heading"><div><p className="eyebrow">YOUR PLAN</p><h2>Assigned exercises</h2></div></div>{result.value.prescriptions.length ? <div className="data-list">{result.value.prescriptions.map((item) => <article className="patient-exercise" key={item.id}><div><h3>{item.exercise?.title ?? "Exercise plan"}</h3><p>{item.patientInstructions || item.exercise?.instructions}</p>{item.constraints && <p className="prescription-meta">{item.constraints.sets} sets · {item.constraints.repetitions} repetitions · target {item.constraints.targetMinDegrees}–{item.constraints.targetMaxDegrees}° · prescribed maximum {item.constraints.prescribedMaxDegrees}°</p>}</div><Link className="quiet-link" href={`/patient/exercises/${item.id}`}>Review and start →</Link></article>)}</div> : <p className="muted-copy">No active exercises have been assigned. Contact your physiotherapist for guidance.</p>}</section>
      <aside className="platform-note"><strong>Calibration and functional 3D twin are not available yet.</strong><span>The current live exercise supports projected 2D movement observations. Kinora does not compare movement with the reference recording.</span></aside>
      <section className="workspace-section"><div className="section-heading"><div><p className="eyebrow">YOUR ACTIVITY</p><h2>Recent sessions</h2></div></div>{result.value.sessions.length ? result.value.sessions.map((session) => <SessionReview key={session.id} session={session}/>) : <p className="muted-copy">Completed session observations will appear here.</p>}</section>
    </>}
    <footer className="platform-footer"><span>PATIENT ACCESS · VERIFIED PROFILE</span><span>Stop movement if you feel discomfort and contact your physiotherapist.</span></footer>
  </main>;
}
