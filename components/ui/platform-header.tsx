import Link from "next/link";
import { PRODUCT_WORDMARK } from "@/lib/brand";
import type { UserRole } from "@/types/contracts";
import { signOut } from "@/app/auth-actions";
import { ThemeControl } from "@/components/site/theme-control";

export function PlatformHeader({ role, displayName }: { role: UserRole; displayName: string }) {
  const label = role === "therapist" ? "THERAPIST WORKSPACE" : "PATIENT WORKSPACE";
  return <header className="platform-header">
    <Link className="brand" href={role === "therapist" ? "/therapist" : "/patient"} aria-label="Kinora workspace home"><span className="brand-mark" aria-hidden="true">k</span><span>{PRODUCT_WORDMARK}</span></Link>
    <span className="platform-role">{label}</span>
    <div className="platform-user"><span>{displayName}</span><ThemeControl/><form action={signOut}><button className="text-button" type="submit">Sign out</button></form></div>
  </header>;
}
