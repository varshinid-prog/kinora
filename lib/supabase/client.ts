"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readSupabasePublicConfig } from "./config";

let browserClient: SupabaseClient | null = null;

/** Returns null until public project configuration exists; never uses a service key. */
export function getBrowserSupabaseClient(): SupabaseClient | null {
  const config = readSupabasePublicConfig();
  if (!config) return null;
  browserClient ??= createBrowserClient(config.url, config.publishableKey);
  return browserClient;
}
