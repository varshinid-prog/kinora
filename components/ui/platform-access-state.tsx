import Link from "next/link";
import { signOut } from "@/app/auth-actions";
import type { PlatformAccount } from "@/lib/supabase/account";

export function PlatformAccessState({ state, retryPath }: { state: Exclude<PlatformAccount, { status: "ready" | "signed-out" }>; retryPath: string }) {
  const copy = {
    unconfigured: ["Platform setup needed", "Secure sign-in is not configured yet. Ask the Kinora administrator to check the Supabase environment values."],
    unavailable: ["Workspace unavailable", "Kinora could not verify your account right now. Retry when the connection is available."],
    unprovisioned: ["Account setup needed", "This account is not linked to an approved therapist or patient profile. Contact your administrator."],
  } as const;
  const [title, message] = copy[state.status];

  return <section className="platform-state" aria-labelledby="access-state-title" role="status">
    <p className="eyebrow">SECURE ACCESS</p>
    <h1 id="access-state-title">{title}</h1>
    <p>{message}</p>
    <div className="platform-state-actions">
      {state.status === "unavailable" && <Link className="quiet-link" href={retryPath}>Retry</Link>}
      {state.status === "unprovisioned" && <form action={signOut}><button className="text-button" type="submit">Sign out</button></form>}
    </div>
  </section>;
}
