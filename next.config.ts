import type { NextConfig } from "next";
import { buildContentSecurityPolicy } from "./lib/security/content-security-policy";

const development = process.env.NODE_ENV !== "production";
const contentSecurityPolicy = buildContentSecurityPolicy({
  development,
  analyticsEnabled: process.env.NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS === "true",
});
const commonHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(!development ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  async headers() { return [{ source: "/:path*", headers: commonHeaders }]; },
};
export default nextConfig;
