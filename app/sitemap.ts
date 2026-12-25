import type { MetadataRoute } from "next";
import { getPublicSiteOrigin } from "@/lib/site/origin";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getPublicSiteOrigin().origin;
  const now = new Date("2026-12-26T00:00:00.000Z");
  return ["/", "/faq", "/privacy", "/terms"].map((path) => ({ url: `${origin}${path}`, lastModified: now, changeFrequency: path === "/" ? "monthly" : "yearly", priority: path === "/" ? 1 : 0.5 }));
}
