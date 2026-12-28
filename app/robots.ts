import type { MetadataRoute } from "next";
import { getPublicSiteOrigin } from "@/lib/site/origin";

export default function robots(): MetadataRoute.Robots {
  const origin = getPublicSiteOrigin().origin;
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/login", "/patient", "/therapist", "/search", "/dev"] }], sitemap: `${origin}/sitemap.xml` };
}
