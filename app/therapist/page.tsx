import { PlatformAccessState } from "@/components/ui/platform-access-state";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";

export default async function TherapistWorkspace() {
  const account = await requirePlatformRole("therapist");
  if (account.status !== "ready") return <main className="platform-page"><PlatformAccessState state={account} retryPath="/therapist" /></main>;

  return <main className="platform-page">
    <PlatformHeader role="therapist" displayName={account.displayName} />
    <section className="platform-intro" aria-labelledby="workspace-title">
      <p className="eyebrow">KINORA · CLINICAL WORKSPACE</p>
      <h1 id="workspace-title">A considered view of each person’s movement.</h1>
      <p className="platform-lede">Your therapist account is verified. Patient management and exercise authoring are the next platform milestone.</p>
    </section>
    <section className="platform-empty" aria-labelledby="patient-list-title">
      <span className="principle-index">WORKSPACE STATUS</span>
      <h2 id="patient-list-title">Patient records are not available yet.</h2>
      <p>This foundation does not include patient records or prescriptions. No patient data has been loaded.</p>
    </section>
    <footer className="platform-footer"><span>THERAPIST ACCESS · VERIFIED PROFILE</span><span>Kinora supports clinician-led care; it does not diagnose or prescribe.</span></footer>
  </main>;
}
