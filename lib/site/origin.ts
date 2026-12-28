interface SiteOriginOptions { siteUrl?: string | null; nodeEnv?: string }

export function getPublicSiteOrigin(options: SiteOriginOptions = {}): URL {
  const configured = options.siteUrl === undefined ? process.env.NEXT_PUBLIC_SITE_URL : options.siteUrl;
  if (configured) return new URL(configured);
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV;
  return new URL(nodeEnv === "production" ? "https://kinora-rehab.vercel.app" : "http://localhost:3000");
}
