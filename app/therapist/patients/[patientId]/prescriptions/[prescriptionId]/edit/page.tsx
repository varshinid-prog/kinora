import Link from "next/link";
import { notFound } from "next/navigation";
import { PrescriptionEditForm } from "@/components/exercise-studio/prescription-edit-form";
import { updateExercisePrescription } from "@/app/therapist/actions";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistPatientDetail } from "@/lib/services/workflows";

export default async function EditPrescriptionPage({ params }: { params: Promise<{ patientId: string; prescriptionId: string }> }) {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><h1>Therapist access required</h1></main>;
  const { patientId, prescriptionId } = await params;
  const result = await getTherapistPatientDetail(account.id, patientId);
  if (!result.ok && result.error === "not-found") notFound();
  const patient = result.ok ? result.value : null;
  const prescription = patient?.prescriptions.find((item) => item.id === prescriptionId);
  if (patient && !prescription) notFound();

  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/>
    <div className="workflow-page"><Link className="quiet-link" href={`/therapist/patients/${patientId}`}>← Alex&apos;s patient plan</Link>
      {!patient || !prescription ? <section className="platform-state" role="alert"><h1>Prescription unavailable</h1><p>Kinora could not load this prescription. Refresh the patient plan and try again.</p></section>
        : <><p className="eyebrow">ACTIVE PRESCRIPTION · EDIT PLAN</p><h1>Edit Alex&apos;s exercise plan.</h1>
          <p className="platform-lede">Save plan changes without recording another reference. Any session already in progress keeps its start-of-session constraints.</p>
          {!prescription.constraints || !prescription.exercise ? <section className="platform-state" role="alert"><h2>Plan cannot be edited</h2><p>Exercise details or constraints could not be validated.</p></section>
            : prescription.status !== "active" ? <section className="platform-state" role="status"><h2>This prescription is {prescription.status}.</h2><p>Only an active plan can be edited. Create a new assignment if Alex needs a new plan.</p></section>
              : <><PrescriptionEditForm action={updateExercisePrescription} patientId={patientId} prescriptionId={prescription.id}
                title={prescription.exercise.title} instructions={prescription.exercise.instructions} patientInstructions={prescription.patientInstructions} constraints={prescription.constraints}/>
                <p className="muted-copy">Reference: {prescription.referenceMotion ? "validated therapist reference retained" : "no reference attached"}. Calibration is stored separately and is not changed by prescription edits.</p>
                <Link className="quiet-link" href={`/therapist/patients/${patientId}/prescriptions/${prescription.id}/replace-reference`}>Replace reference recording →</Link></>}
        </>}
    </div><footer className="platform-footer">THERAPIST-APPROVED PRESCRIPTION · PATIENT OWNERSHIP ENFORCED</footer>
  </main>;
}
