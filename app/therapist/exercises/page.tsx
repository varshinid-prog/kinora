import Link from "next/link";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistOverview } from "@/lib/services/workflows";

export default async function ExercisesPage() {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><h1>Therapist access required</h1></main>;
  const result = await getTherapistOverview(account.id);
  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/><section className="workspace-heading"><div><p className="eyebrow">PRACTICE LIBRARY</p><h1>Exercise library</h1><p className="platform-lede">Clinician authored and assigned movement plans.</p></div><Link className="primary-link" href="/therapist/exercises/new">Author shoulder abduction ↗</Link></section>{!result.ok ? <section className="platform-state" role="alert"><h2>Exercise library unavailable</h2><p>Kinora could not load the library.</p><Link className="quiet-link" href="/therapist/exercises">Retry</Link></section> : result.value.exercises.length ? <div className="data-list">{result.value.exercises.map((exercise) => <article className="data-row" key={exercise.id}><span className="row-main"><strong>{exercise.title}</strong><small>{exercise.exerciseType.replaceAll("_", " ")} · {exercise.affectedSide} · {exercise.cameraView} view</small><small>{exercise.instructions}</small></span><span className="row-meta">{exercise.approvedAt ? "Approved" : "Draft"}</span></article>)}</div> : <section className="empty-inline"><h2>No exercises in your library</h2><p>Shoulder abduction authoring is available for therapist reviewed assignments.</p><Link className="quiet-link" href="/therapist/exercises/new">Author an exercise</Link></section>}<footer className="platform-footer">MOVEMENT ENGINE · LIVE CAPTURE NOT YET AVAILABLE</footer></main>;
}
