import Link from "next/link";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistOverview } from "@/lib/services/workflows";

export default async function ConcernsPage() {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><h1>Therapist access required</h1></main>;
  const result = await getTherapistOverview(account.id);
  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/><div className="workflow-page"><Link className="quiet-link" href="/therapist">← Workspace</Link><p className="eyebrow">PATIENT FOLLOW UP</p><h1>Patient concerns</h1><p className="platform-lede">Messages are visible only to the assigned therapist.</p>{!result.ok ? <p className="auth-notice" role="alert">Concerns could not be loaded.</p> : result.value.openConcerns.length ? <div className="data-list">{result.value.openConcerns.map((concern) => <article className="data-row" key={concern.id}><span className="row-main"><strong>{concern.patientName}</strong><small>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(concern.createdAt))}</small><small>{concern.originalText}</small></span><span className="row-meta">Open</span></article>)}</div> : <section className="empty-inline"><h2>No open concerns</h2><p>New patient reported concerns will be listed here.</p></section>}</div><footer className="platform-footer">FOLLOW UP · CLINICIAN REVIEW</footer></main>;
}
