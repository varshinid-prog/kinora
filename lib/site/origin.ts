export function getPublicSiteOrigin(): URL {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return new URL(configured);
  return new URL(process.env.NODE_ENV === "production" ? "https://kinora-eight-gamma.vercel.app" : "http://localhost:3000");
}
