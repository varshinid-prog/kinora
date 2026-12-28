import Link from "next/link";
import { PatientForm } from "@/components/dashboard/patient-form";
import { createPatient } from "@/app/therapist/actions";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";

export default async function NewPatientPage() {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><h1>Therapist access required</h1></main>;
  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/><div className="workflow-page"><Link className="quiet-link" href="/therapist/patients">← Patients</Link><p className="eyebrow">PATIENT MANAGEMENT</p><h1>Add a patient record.</h1><p className="platform-lede">This creates a therapist-owned record. Account linking is managed by the Kinora administrator.</p><PatientForm action={createPatient}/></div><footer className="platform-footer">THERAPIST ACCESS · VERIFIED PROFILE</footer></main>;
}
