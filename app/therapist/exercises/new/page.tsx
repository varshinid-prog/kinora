import Link from "next/link";
import { AssignmentForm } from "@/components/exercise-studio/assignment-form";
import { createExerciseAndAssign } from "@/app/therapist/actions";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistOverview } from "@/lib/services/workflows";

export default async function NewExercisePage() {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><h1>Therapist access required</h1></main>;
  const result = await getTherapistOverview(account.id);
  const patients = result.ok ? result.value.patients.map(({ id, displayName, affectedSide }) => ({ id, displayName, affectedSide })) : [];
  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/><div className="workflow-page"><Link className="quiet-link" href="/therapist/exercises">← Exercise library</Link><p className="eyebrow">SHOULDER ABDUCTION · AUTHORING</p><h1>Set an exercise with care.</h1><p className="platform-lede">Define a prescribed range and quality limits, then assign the plan to one of your patients.</p>{!result.ok && <p className="auth-notice" role="alert">Patient records could not load. Retry before creating an assignment.</p>}{!patients.length && result.ok && <p className="auth-notice">Add a patient record before creating an assignment. <Link href="/therapist/patients/new">Add patient</Link></p>}<AssignmentForm action={createExerciseAndAssign} patients={patients}/></div><footer className="platform-footer">EXERCISE AUTHORING · THERAPIST REVIEW REQUIRED</footer></main>;
}
