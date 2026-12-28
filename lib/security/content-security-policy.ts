export interface ContentSecurityPolicyOptions {
  development: boolean;
  analyticsEnabled: boolean;
}

export function buildContentSecurityPolicy({ development, analyticsEnabled }: ContentSecurityPolicyOptions): string {
  const scriptSources = [
    "'self'",
    "'unsafe-inline'",
    "'wasm-unsafe-eval'",
    ...(development ? ["'unsafe-eval'"] : []),
    ...(analyticsEnabled ? ["https://va.vercel-scripts.com"] : []),
  ].join(" ");
  const scriptElementSources = [
    "'self'",
    "'unsafe-inline'",
    ...(analyticsEnabled ? ["https://va.vercel-scripts.com"] : []),
  ].join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSources}`,
    `script-src-elem ${scriptElementSources}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://jlvhwsnhyisbdengnlnj.supabase.co wss://jlvhwsnhyisbdengnlnj.supabase.co",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "child-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(development ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
