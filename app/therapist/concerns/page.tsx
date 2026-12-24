import Link from "next/link";
import { PlatformHeader } from "@/components/ui/platform-header";
import { ConcernReviewForm } from "@/components/dashboard/concern-review-form";
import { reviewPatientConcern } from "@/app/therapist/actions";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistConcerns } from "@/lib/services/workflows";

export default async function ConcernsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><h1>Therapist access required</h1></main>;
  const params = await searchParams;
  const status = params.status === "reviewed" ? "reviewed" : params.status === "all" ? "all" : "open";
  const result = await getTherapistConcerns(account.id, status);
  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/><div className="workflow-page concern-page"><Link className="quiet-link" href="/therapist">← Workspace</Link><p className="eyebrow">PATIENT FOLLOW UP</p><h1>Patient concerns</h1><p className="platform-lede">Review the patient’s original report and add a response. Concerns do not change prescriptions automatically.</p>
    <nav className="concern-filters" aria-label="Concern status"><Link aria-current={status === "open" ? "page" : undefined} href="/therapist/concerns">Open</Link><Link aria-current={status === "reviewed" ? "page" : undefined} href="/therapist/concerns?status=reviewed">Reviewed</Link><Link aria-current={status === "all" ? "page" : undefined} href="/therapist/concerns?status=all">All concerns</Link></nav>
    {!result.ok ? <section className="platform-state" role="alert"><h2>Concerns unavailable</h2><p>Kinora could not load concerns for your assigned patients.</p><Link className="quiet-link" href={`/therapist/concerns${status === "open" ? "" : `?status=${status}`}`}>Retry</Link></section> : result.value.length ? <div className="concern-list">{result.value.map((concern) => <article className="concern-card" key={concern.id}><header><div><h2><Link href={`/therapist/patients/${concern.patientId}`}>{concern.patientName}</Link></h2><time dateTime={concern.createdAt}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(concern.createdAt))}</time></div><span className="concern-status">{concern.reviewStatus}</span></header><p className="concern-original">{concern.originalText}</p>{concern.sessionId && <Link className="quiet-link" href={`/therapist/patients/${concern.patientId}#session-${concern.sessionId}`}>Open related session observations</Link>}
      {concern.reviewStatus === "open" ? <ConcernReviewForm action={reviewPatientConcern} concernId={concern.id}/> : <div className="concern-response"><p className="muted-copy">Reviewed{concern.reviewedAt ? ` · ${new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(concern.reviewedAt))}` : ""}</p><p><strong>Therapist response</strong>{concern.therapistResponse ?? "No response was added."}</p></div>}</article>)}</div> : <section className="empty-inline" role="status"><h2>{status === "open" ? "No open concerns" : status === "reviewed" ? "No reviewed concerns yet" : "No concerns have been reported"}</h2><p>{status === "open" ? "New concerns from your assigned patients will appear here." : "Patient reports and responses will be listed here when available."}</p></section>}</div><footer className="platform-footer">FOLLOW UP · ASSIGNED PATIENTS ONLY</footer></main>;
}
