import type { NextConfig } from "next";

const development = process.env.NODE_ENV !== "production";
const analyticsScript = process.env.NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS === "true" ? ["https://va.vercel-scripts.com"] : [];
const scriptSources = ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", ...analyticsScript, ...(development ? ["'unsafe-eval'"] : [])].join(" ");
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSources}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://jlvhwsnhyisbdengnlnj.supabase.co wss://jlvhwsnhyisbdengnlnj.supabase.co https://cdn.jsdelivr.net https://storage.googleapis.com",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(development ? [] : ["upgrade-insecure-requests"]),
].join("; ");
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
