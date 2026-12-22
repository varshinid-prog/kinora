import { PlatformAccessState } from "@/components/ui/platform-access-state";
import { PlatformHeader } from "@/components/ui/platform-header";
import { requirePlatformRole } from "@/lib/supabase/account";

export default async function PatientWorkspace() {
  const account = await requirePlatformRole("patient");
  if (account.status !== "ready") return <main className="platform-page"><PlatformAccessState state={account} retryPath="/patient" /></main>;

  return <main className="platform-page">
    <PlatformHeader role="patient" displayName={account.displayName} />
    <section className="platform-intro" aria-labelledby="workspace-title">
      <p className="eyebrow">KINORA · YOUR WORKSPACE</p>
      <h1 id="workspace-title">Movement, at a pace guided by your physiotherapist.</h1>
      <p className="platform-lede">Your patient account is verified. This foundation does not yet load exercise assignments or movement sessions.</p>
    </section>
    <section className="platform-empty" aria-labelledby="assignment-title">
      <span className="principle-index">WORKSPACE STATUS</span>
      <h2 id="assignment-title">No exercise assignment is loaded.</h2>
      <p>Your physiotherapist will provide approved exercises when the assignment workflow is available. Follow their current instructions and contact them with questions.</p>
    </section>
    <footer className="platform-footer"><span>PATIENT ACCESS · VERIFIED PROFILE</span><span>You can stop any exercise and contact your physiotherapist if you feel discomfort.</span></footer>
  </main>;
}
