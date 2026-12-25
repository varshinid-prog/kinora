import type { Metadata } from "next";
import { PublicShell } from "@/components/site/public-shell";
import { SearchInterface } from "@/components/site/search-interface";
import { getPlatformAccount } from "@/lib/supabase/account";

export const metadata: Metadata = { title: "Search Kinora", description: "Search public Kinora information or find content available to your signed-in role.", robots: { index: false, follow: false } };

export default async function SearchPage() {
  const account = await getPlatformAccount();
  return <PublicShell><main id="main-content" className="public-main search-main"><p className="eyebrow">KINORA · SEARCH</p><h1>Find your way.</h1><p className="public-lede">Search public information. When you’re signed in, results may also include content your account is allowed to access.</p><SearchInterface signedIn={account.status === "ready"}/></main></PublicShell>;
}
