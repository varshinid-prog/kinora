import { describe, expect, it } from "vitest";
import { publicPageMetadata } from "./public-metadata";

describe("public page metadata", () => {
  it("uses the configured deployment origin for canonical and social URLs", () => {
    const metadata = publicPageMetadata("/privacy", "Privacy", "Policy draft", new URL("https://kinora-rehab.vercel.app"));
    expect(String(metadata.alternates?.canonical)).toBe("https://kinora-rehab.vercel.app/privacy");
    expect(String(metadata.openGraph?.url)).toBe("https://kinora-rehab.vercel.app/privacy");
    const images = metadata.openGraph?.images;
    const image = Array.isArray(images) ? images[0] : images;
    expect(image && typeof image === "object" && "url" in image ? String(image.url) : String(image ?? "")).toBe("https://kinora-rehab.vercel.app/branding/kinora-social.png");
    expect(image && typeof image === "object" && "width" in image ? image.width : null).toBe(1200);
    const twitterImage = metadata.twitter?.images;
    expect(String(Array.isArray(twitterImage) ? twitterImage[0] : twitterImage)).toBe("https://kinora-rehab.vercel.app/branding/kinora-social.png");
  });
});
