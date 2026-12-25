"use server";

import { getPlatformAccount } from "@/lib/supabase/account";
import { getServerSupabaseClient } from "@/lib/supabase/server";
import { escapeLikeQuery, validateSearchQuery } from "@/lib/site/search";

export type SearchResult = { title: string; detail: string; href: string };
export type SearchState = { query: string; results: SearchResult[]; error: string | null; searched: boolean };
const publicEntries: SearchResult[] = [
  { title: "How Kinora works", detail: "Therapist-led prototype workflow and supported exercise", href: "/faq" },
  { title: "Privacy policy draft", detail: "Camera processing, stored derived data and optional analytics", href: "/privacy" },
  { title: "Terms of use draft", detail: "Prototype limits, account access and user responsibilities", href: "/terms" },
];

export async function searchSite(_previous: SearchState, formData: FormData): Promise<SearchState> {
  const query = validateSearchQuery(formData.get("q"));
  if (!query) return { query: "", results: [], error: "Enter 2–80 characters. Markup and control characters are not accepted.", searched: true };
  const normalized = query.toLocaleLowerCase();
  const results = publicEntries.filter((entry) => `${entry.title} ${entry.detail}`.toLocaleLowerCase().includes(normalized));
  const account = await getPlatformAccount();
  if (account.status !== "ready") return { query, results, error: account.status === "unavailable" ? "Account-specific search is temporarily unavailable." : null, searched: true };
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { query, results, error: "Account-specific search is temporarily unavailable.", searched: true };

  const pattern = `%${escapeLikeQuery(query)}%`;
  const [{ data: exerciseRows, error: exerciseError }, { data: prescriptionRows, error: prescriptionError }, { data: concernRows, error: concernError }] = await Promise.all([
    supabase.from("exercises").select("id,title").ilike("title", pattern).limit(10),
    supabase.from("prescriptions").select("id,patient_id,patient_instructions").ilike("patient_instructions", pattern).limit(10),
    supabase.from("concerns").select("patient_id,original_text").ilike("original_text", pattern).limit(10),
  ]);
  if (exerciseError || prescriptionError || concernError) return { query, results, error: "Some account results could not be loaded. Try again in a moment.", searched: true };

  for (const item of exerciseRows ?? []) results.push({ title: item.title, detail: "Exercise available to your account", href: account.role === "therapist" ? "/therapist/exercises" : "/patient" });
  for (const prescription of prescriptionRows ?? []) results.push({ title: "Exercise assignment", detail: prescription.patient_instructions, href: account.role === "patient" ? `/patient/exercises/${prescription.id}` : `/therapist/patients/${prescription.patient_id}` });
  for (const concern of concernRows ?? []) results.push({ title: "Patient concern", detail: concern.original_text.slice(0, 120), href: account.role === "therapist" ? `/therapist/patients/${concern.patient_id}` : "/patient" });
  if (account.role === "therapist") {
    const { data: patientRows, error: patientError } = await supabase.from("patients").select("id,display_label").ilike("display_label", pattern).limit(10);
    if (patientError) return { query, results, error: "Some account results could not be loaded. Try again in a moment.", searched: true };
    for (const patient of patientRows ?? []) results.push({ title: patient.display_label, detail: "Patient record available to your therapist account", href: `/therapist/patients/${patient.id}` });
  }
  return { query, results: [...new Map(results.map((result) => [`${result.title}|${result.href}`, result])).values()], error: null, searched: true };
}
