import Link from "next/link";
import { PlatformHeader } from "@/components/ui/platform-header";
import { PlatformAccessState } from "@/components/ui/platform-access-state";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistOverview } from "@/lib/services/workflows";

export default async function PatientsPage() {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><PlatformAccessState state={account} retryPath="/therapist/patients"/></main>;
  const result = await getTherapistOverview(account.id);
  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/><section className="workspace-heading"><div><p className="eyebrow">PATIENT MANAGEMENT</p><h1>Your patients</h1><p className="platform-lede">Patient records and their linked exercise activity.</p></div><Link className="primary-link" href="/therapist/patients/new">Add patient ↗</Link></section>{!result.ok ? <section className="platform-state" role="alert"><h2>Patient list unavailable</h2><p>Kinora could not load your patient records.</p><Link className="quiet-link" href="/therapist/patients">Retry</Link></section> : result.value.patients.length ? <div className="data-list">{result.value.patients.map((patient) => <Link className="data-row" href={`/therapist/patients/${patient.id}`} key={patient.id}><span className="row-main"><strong>{patient.displayName}</strong><small>{patient.affectedSide ? `${patient.affectedSide} side` : "Side not recorded"} · Added {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(patient.createdAt))}</small></span><span className="row-meta">{patient.activePrescriptionCount} active · {patient.recentSessionCount} sessions ↗</span></Link>)}</div> : <section className="empty-inline"><h2>No patient records yet</h2><p>Create a record to start authoring an exercise assignment.</p><Link className="quiet-link" href="/therapist/patients/new">Add a patient</Link></section>}<footer className="platform-footer">PATIENT RECORDS · ACCESS LIMITED TO YOUR THERAPIST ACCOUNT</footer></main>;
}
