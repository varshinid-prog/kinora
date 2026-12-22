"use server";

import { redirect } from "next/navigation";
import { signInCredentialsSchema } from "@/lib/auth/credentials";
import { dashboardPathForRole } from "@/lib/auth/roles";
import { getPlatformAccount } from "@/lib/supabase/account";
import { getServerSupabaseClient } from "@/lib/supabase/server";

export async function signIn(_previousState: { message: string | null }, formData: FormData) {
  const parsed = signInCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { message: "Enter a valid email address and password." };

  const supabase = await getServerSupabaseClient();
  if (!supabase) return { message: "Sign-in is unavailable because the platform is not configured." };

  try {
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) return { message: "We could not sign you in. Check your details or contact your Kinora administrator." };
  } catch {
    return { message: "Kinora could not reach the sign-in service. Please try again." };
  }

  const account = await getPlatformAccount();
  if (account.status === "ready") redirect(dashboardPathForRole(account.role));
  if (account.status === "unprovisioned") {
    await supabase.auth.signOut();
    return { message: "This account is not linked to an approved Kinora role. Contact your administrator." };
  }
  if (account.status === "unavailable") return { message: "Kinora could not verify your account role. Please try again." };

  await supabase.auth.signOut();
  return { message: "This account is not ready for Kinora sign-in. Contact your administrator." };
}
