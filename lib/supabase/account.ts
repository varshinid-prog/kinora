import "server-only";

import { redirect } from "next/navigation";
import type { UserRole } from "@/types/contracts";
import { canAccessDashboard, dashboardPathForRole, isUserRole } from "@/lib/auth/roles";
import { getServerSupabaseClient } from "./server";

export type PlatformAccount =
  | { status: "unconfigured" }
  | { status: "signed-out" }
  | { status: "unavailable" }
  | { status: "unprovisioned" }
  | { status: "ready"; id: string; displayName: string; role: UserRole };

export async function getPlatformAccount(): Promise<PlatformAccount> {
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { status: "unconfigured" };

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (!userData.user) {
      if (userError && userError.name !== "AuthSessionMissingError") return { status: "unavailable" };
      return { status: "signed-out" };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, role, display_name")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (profileError) return { status: "unavailable" };
    if (!profile || !isUserRole(profile.role)) return { status: "unprovisioned" };

    return { status: "ready", id: profile.id, displayName: profile.display_name, role: profile.role };
  } catch {
    return { status: "unavailable" };
  }
}

export async function requirePlatformRole(role: UserRole): Promise<Exclude<PlatformAccount, { status: "signed-out" }>> {
  const account = await getPlatformAccount();
  if (account.status === "signed-out") redirect("/login");
  if (account.status === "ready" && !canAccessDashboard(account.role, dashboardPathForRole(role))) redirect(dashboardPathForRole(account.role));
  return account;
}
