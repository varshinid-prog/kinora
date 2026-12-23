import Link from "next/link";
import { PlatformHeader } from "@/components/ui/platform-header";
import { PlatformAccessState } from "@/components/ui/platform-access-state";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistOverview } from "@/lib/services/workflows";
import { SessionReview } from "@/components/dashboard/session-review";

export default async function TherapistWorkspace() {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><PlatformAccessState state={account} retryPath="/therapist" /></main>;
  const result = await getTherapistOverview(account.id);
  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName} />
    <section className="workspace-heading"><div><p className="eyebrow">KINORA · CLINICAL WORKSPACE</p><h1>Care, clearly in view.</h1><p className="platform-lede">A practical overview of your caseload, prescribed movement and patient follow-up.</p></div><Link className="primary-link" href="/therapist/patients/new">Add patient <span aria-hidden="true">↗</span></Link></section>
    {!result.ok ? <section className="platform-state" role="alert"><h2>Workspace unavailable</h2><p>{result.error === "unconfigured" ? "Patient records are unavailable because the platform is not configured." : "Kinora could not load your workspace. Please retry."}</p><Link className="quiet-link" href="/therapist">Retry</Link></section> : <>
      {result.value.warnings.map((warning) => <p className="auth-notice" role="status" key={warning}>{warning}</p>)}
      <section className="metric-strip" aria-label="Workspace summary"><div><span>Patients</span><strong>{result.value.patients.length}</strong></div><div><span>Active prescriptions</span><strong>{result.value.activePrescriptionCount}</strong></div><div><span>Recent sessions</span><strong>{result.value.recentSessions.length}</strong></div><div><span>Open concerns</span><strong>{result.value.openConcerns.length}</strong></div></section>
      <section className="workspace-section"><div className="section-heading"><div><p className="eyebrow">YOUR CASELOAD</p><h2>Patients</h2></div><Link className="quiet-link" href="/therapist/patients">All patients <span aria-hidden="true">→</span></Link></div>
        {result.value.patients.length ? <div className="data-list">{result.value.patients.slice(0, 8).map((patient) => <Link className="data-row" href={`/therapist/patients/${patient.id}`} key={patient.id}><span className="row-main"><strong>{patient.displayName}</strong><small>{patient.affectedSide ? `${patient.affectedSide} side` : "Side not recorded"} · {patient.activePrescriptionCount} active prescription{patient.activePrescriptionCount === 1 ? "" : "s"}</small></span><span className="row-meta">{patient.recentSessionCount} recent sessions <span aria-hidden="true">↗</span></span></Link>)}</div> : <div className="empty-inline"><p>No patient records yet.</p><Link className="quiet-link" href="/therapist/patients/new">Create your first record</Link></div>}
      </section>
      <div className="workspace-columns"><section className="workspace-section"><div className="section-heading"><div><p className="eyebrow">PRACTICE LIBRARY</p><h2>Exercises</h2></div><Link className="quiet-link" href="/therapist/exercises">Open library →</Link></div>{result.value.exercises.slice(0, 4).map((exercise) => <article className="compact-row" key={exercise.id}><strong>{exercise.title}</strong><span>{exercise.exerciseType.replaceAll("_", " ")} · {exercise.affectedSide}</span></article>)}{!result.value.exercises.length && <p className="muted-copy">Your approved exercise library is empty.</p>}</section>
        <section className="workspace-section"><div className="section-heading"><div><p className="eyebrow">FOLLOW UP</p><h2>Patient concerns</h2></div><Link className="quiet-link" href="/therapist/concerns">Review →</Link></div>{result.value.openConcerns.length ? result.value.openConcerns.slice(0, 4).map((concern) => <article className="compact-row" key={concern.id}><strong>{concern.patientName}</strong><span>{concern.originalText}</span></article>) : <p className="muted-copy">No open concerns reported.</p>}</section></div>
      <section className="workspace-section"><div className="section-heading"><div><p className="eyebrow">ACTIVITY</p><h2>Recent sessions</h2></div></div>{result.value.recentSessions.length ? <div className="session-list">{result.value.recentSessions.slice(0, 5).map((session) => <div key={session.id}><p className="eyebrow">{session.patientName}</p><SessionReview session={session}/></div>)}</div> : <p className="muted-copy">No completed session observations have been saved.</p>}</section>
    </>}
    <footer className="platform-footer"><span>THERAPIST ACCESS · VERIFIED PROFILE</span><span>Kinora supports clinician-led care; it does not diagnose or prescribe.</span></footer></main>;
}
