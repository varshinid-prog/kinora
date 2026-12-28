import Link from "next/link";
import { notFound } from "next/navigation";
import { PatientForm } from "@/components/dashboard/patient-form";
import { ReferenceMotionPlayer } from "@/components/movement-engine";
import { SessionReview } from "@/components/dashboard/session-review";
import { PrescriptionStatusControl } from "@/components/dashboard/prescription-status-control";
import { ProgressAnalytics } from "@/components/dashboard/progress-analytics";
import { DigitalTwinViewer } from "@/components/digital-twin/digital-twin-viewer";
import { setPrescriptionStatus, updatePatient } from "@/app/therapist/actions";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistPatientDetail } from "@/lib/services/workflows";

export default async function PatientDetailPage({ params, searchParams }: { params: Promise<{ patientId: string }>; searchParams: Promise<{ assignment?: string | string[]; updated?: string | string[]; referenceUpdated?: string | string[] }> }) {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><h1>Therapist access required</h1></main>;
  const [{ patientId }, query] = await Promise.all([params, searchParams]);
  const result = await getTherapistPatientDetail(account.id, patientId);
  if (!result.ok && result.error === "not-found") notFound();
  const assignmentId = typeof query.assignment === "string" ? query.assignment : null;
  const updatedId = typeof query.updated === "string" ? query.updated : null;
  const referenceUpdatedId = typeof query.referenceUpdated === "string" ? query.referenceUpdated : null;
  const confirmedAssignment = result.ok && assignmentId
    ? result.value.prescriptions.find((prescription) => prescription.id === assignmentId && prescription.referenceMotion !== null)
    : undefined;
  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/>
    {!result.ok ? <section className="platform-state" role="alert"><h1>Patient record unavailable</h1><p>Kinora could not load this record.</p><Link className="quiet-link" href="/therapist/patients">Return to patients</Link></section> : <div className="workflow-page profile-page">
      <Link className="quiet-link" href="/therapist/patients">← Patients</Link><p className="eyebrow">PATIENT PROFILE</p><h1>{result.value.patient.displayName}</h1>
      {confirmedAssignment && <p className="save-success" role="status">Reference saved and exercise assigned to {result.value.patient.displayName}.</p>}
      {updatedId && result.ok && result.value.prescriptions.some((prescription) => prescription.id === updatedId) && <p className="save-success" role="status">Prescription changes saved. Future sessions use the updated plan; completed session records keep their saved context.</p>}
      {referenceUpdatedId && result.ok && result.value.prescriptions.some((prescription) => prescription.id === referenceUpdatedId) && <p className="save-success" role="status">Replacement reference saved for future sessions.</p>}
      <p className="platform-lede">{result.value.patient.affectedSide ? `${result.value.patient.affectedSide} side affected` : "Affected side not recorded"} · {result.value.patient.profileId ? "Patient account linked" : "No patient account linked"}</p>
      <div className="section-heading"><div><p className="eyebrow">CLINICAL DETAILS</p><h2>Patient information</h2></div></div>
      <PatientForm action={updatePatient} patientId={patientId} initial={{ displayLabel: result.value.patient.displayLabel, affectedSide: result.value.patient.affectedSide ?? "", rehabilitationNotes: result.value.patient.rehabilitationNotes }}/>
      <div className="section-heading profile-subhead"><div><p className="eyebrow">PRESCRIPTIONS</p><h2>Exercise plan</h2></div><Link className="quiet-link" href="/therapist/exercises/new">Create assignment →</Link></div>
      <p className="muted-copy">A new assignment creates a new prescription. Prior session records keep their original prescription; pause or close an earlier plan after reviewing the change.</p>
      {result.value.prescriptions.length ? result.value.prescriptions.map((item) => <section className="prescription-review" key={item.id}><div className="data-row"><span className="row-main"><strong>{item.exercise?.title ?? "Exercise unavailable"}</strong><small>{item.status} · {item.exercise?.affectedSide ?? "side unavailable"}</small><small>{item.patientInstructions || item.exercise?.instructions}</small></span><span className="row-meta">{item.constraints ? `${item.constraints.sets} × ${item.constraints.repetitions} · ${item.constraints.sets * item.constraints.repetitions} total` : "Limits unavailable"}</span></div>{item.status === "active" && <div className="prescription-actions"><Link className="quiet-link" href={`/therapist/patients/${patientId}/prescriptions/${item.id}/edit`}>Edit prescription</Link><Link className="quiet-link" href={`/therapist/patients/${patientId}/prescriptions/${item.id}/replace-reference`}>Replace reference</Link></div>}{item.referenceMotion && <ReferenceMotionPlayer motion={item.referenceMotion}/>}<PrescriptionStatusControl action={setPrescriptionStatus} patientId={patientId} prescription={item}/></section>) : <p className="muted-copy">No exercise assignments yet.</p>}
      <div className="workspace-columns profile-subhead"><section><p className="eyebrow">MOVEMENT PROFILE</p><h2>Calibration</h2><p className="muted-copy">{result.value.patient.calibrationDate ? `Relative proportion profile dated ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(result.value.patient.calibrationDate))}` : "No calibration profile has been saved."}</p>{result.value.twinProfile ? <DigitalTwinViewer profile={result.value.twinProfile}/> : <p className="muted-copy">Patient can calibrate from their workspace when ready.</p>}</section>
        <section><p className="eyebrow">FOLLOW UP</p><h2>Concerns</h2>{result.value.concerns.length ? result.value.concerns.map((concern) => <article className="compact-row" key={concern.id}><strong>{concern.reviewStatus}</strong><span>{concern.originalText}</span>{concern.sessionId && <Link className="quiet-link" href={`#session-${concern.sessionId}`}>Open related session</Link>}{concern.therapistResponse && <p><strong>Therapist response:</strong> {concern.therapistResponse}</p>}</article>) : <p className="muted-copy">No concerns have been reported.</p>}</section></div>
      <ProgressAnalytics sessions={result.value.sessions}/>
      <section className="workspace-section profile-subhead"><p className="eyebrow">RECENT ACTIVITY</p><h2>Session observations</h2>{result.value.sessions.length ? result.value.sessions.map((session) => <SessionReview key={session.id} session={session}/>) : <p className="muted-copy">No completed sessions have been saved.</p>}</section>
    </div>}
    <footer className="platform-footer">PATIENT PROFILE · PRIVATE TO ASSIGNED THERAPIST</footer>
  </main>;
}
