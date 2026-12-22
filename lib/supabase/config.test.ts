import { describe, expect, it } from "vitest";
import { readSupabasePublicConfig } from "./config";
import { getBrowserSupabaseClient } from "./client";

describe("Supabase public configuration", () => {
  it("waits for both public values without breaking the foundation app", () => {
    expect(readSupabasePublicConfig({})).toBeNull();
  });
  it("accepts the publishable key and legacy anon key alias", () => {
    expect(readSupabasePublicConfig({ NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test" })).toEqual({ url: "https://example.supabase.co", publishableKey: "sb_publishable_test" });
    expect(readSupabasePublicConfig({ NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon_test" })).toEqual({ url: "https://example.supabase.co", publishableKey: "anon_test" });
  });
  it("constructs a browser client from public configuration without making a network request", () => {
    const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const previousKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    try {
      expect(getBrowserSupabaseClient()?.auth).toBeDefined();
    } finally {
      if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;
      if (previousKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = previousKey;
    }
  });
});
