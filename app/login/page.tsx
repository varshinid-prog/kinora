import Link from "next/link";
import { redirect } from "next/navigation";
import { PRODUCT_WORDMARK } from "@/lib/brand";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { getPlatformAccount } from "@/lib/supabase/account";
import { readSupabasePublicConfig } from "@/lib/supabase/config";
import { signOut } from "@/app/auth-actions";
import { LoginForm } from "./login-form";
import { CookiePreferenceLink } from "@/components/site/cookie-preference-link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign in", description: "Secure sign-in for authorised Kinora therapist and patient accounts.", robots: { index: false, follow: false } };

export default async function LoginPage() {
  const account = await getPlatformAccount();
  if (account.status === "ready") redirect(dashboardPathForRole(account.role));

  return <main id="main-content" className="auth-page">
    <header className="auth-header">
      <Link className="brand" href="/" aria-label="Kinora home"><span className="brand-mark" aria-hidden="true">k</span><span>{PRODUCT_WORDMARK}</span></Link>
      <span className="phase">SECURE ACCESS</span>
    </header>
    <section className="auth-main" aria-labelledby="signin-title">
      <p className="eyebrow">KINORA · PLATFORM</p>
      <h1 id="signin-title">Sign in to your workspace.</h1>
      <p className="auth-intro">Use the account provided by your Kinora administrator to continue to your therapist or patient workspace.</p>
      {account.status === "unprovisioned" && <div className="auth-notice auth-notice-error" role="status"><p>This account is not linked to an approved Kinora role. Contact your administrator to finish account setup.</p><form action={signOut}><button className="text-button" type="submit">Sign out</button></form></div>}
      {account.status === "unavailable" && <p className="auth-notice auth-notice-error" role="status">Kinora could not verify the current session. Retry in a moment. If this continues, contact your administrator.</p>}
      <LoginForm configured={Boolean(readSupabasePublicConfig())} />
    </section>
    <footer className="auth-footer"><span>PRIVATE BY DESIGN</span><span>Patient movement and health data require authorised access.</span><nav className="auth-legal-links" aria-label="Legal and privacy"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><CookiePreferenceLink /></nav></footer>
  </main>;
}
