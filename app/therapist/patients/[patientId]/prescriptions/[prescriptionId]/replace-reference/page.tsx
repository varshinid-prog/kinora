import Link from "next/link";
import { notFound } from "next/navigation";
import { ReferenceReplacementForm } from "@/components/exercise-studio/reference-replacement-form";
import { replaceExerciseReference } from "@/app/therapist/actions";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";
import { getTherapistPatientDetail } from "@/lib/services/workflows";

export default async function ReplacePrescriptionReferencePage({ params }: { params: Promise<{ patientId: string; prescriptionId: string }> }) {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><h1>Therapist access required</h1></main>;
  const { patientId, prescriptionId } = await params;
  const result = await getTherapistPatientDetail(account.id, patientId);
  if (!result.ok && result.error === "not-found") notFound();
  const patient = result.ok ? result.value : null;
  const prescription = patient?.prescriptions.find((item) => item.id === prescriptionId);
  if (patient && !prescription) notFound();

  return <main className="platform-page"><PlatformHeader role="therapist" displayName={account.displayName}/>
    <div className="workflow-page"><Link className="quiet-link" href={`/therapist/patients/${patientId}/prescriptions/${prescriptionId}/edit`}>← Back to prescription editing</Link>
      {!patient || !prescription ? <section className="platform-state" role="alert"><h1>Prescription unavailable</h1><p>Kinora could not load this prescription.</p></section>
        : prescription.status !== "active" || !prescription.exercise ? <section className="platform-state" role="status"><h1>This reference cannot be replaced.</h1><p>An active, supported prescription is required.</p></section>
          : <><p className="eyebrow">REFERENCE RECORDING · REPLACEMENT</p><h1>Replace Alex&apos;s therapist reference.</h1>
            <p className="platform-lede">The prescription and patient calibration stay intact. Replacement takes effect for future patient sessions; a session already open retains the reference it loaded.</p>
            <ReferenceReplacementForm action={replaceExerciseReference} patientId={patientId} prescriptionId={prescription.id} affectedSide={prescription.exercise.affectedSide}/>
          </>}
    </div><footer className="platform-footer">POSE-ONLY REFERENCE · CAMERA FRAMES STAY LOCAL</footer>
  </main>;
}
