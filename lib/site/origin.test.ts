import { describe, expect, it } from "vitest";
import { getPublicSiteOrigin } from "./origin";

describe("public site origin", () => {
  it("uses the new production domain when no explicit origin is configured", () => {
    expect(getPublicSiteOrigin({ siteUrl: null, nodeEnv: "production" }).origin).toBe("https://kinora-rehab.vercel.app");
  });

  it("uses an explicit origin in production", () => {
    expect(getPublicSiteOrigin({ siteUrl: "http://localhost:3000", nodeEnv: "production" }).origin).toBe("http://localhost:3000");
  });

  it("keeps the localhost fallback in development", () => {
    expect(getPublicSiteOrigin({ siteUrl: null, nodeEnv: "development" }).origin).toBe("http://localhost:3000");
  });
});
