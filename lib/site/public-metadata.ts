import type { Metadata } from "next";
import { getPublicSiteOrigin } from "./origin";

export function publicPageMetadata(path: string, title: string, description: string, origin: URL = getPublicSiteOrigin()): Metadata {
  const url = new URL(path, origin);
  const image = new URL("/branding/kinora-social.png", origin);
  const preview = { url: image, width: 1200, height: 630, alt: "Kinora rehabilitation platform" };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "website", images: [preview] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
