import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "./content-security-policy";

function directives(policy: string): Map<string, string> {
  return new Map(policy.split(";").map((part) => {
    const [name, ...values] = part.trim().split(/\s+/);
    return [name, values.join(" ")];
  }));
}

describe("MediaPipe-compatible content security policy", () => {
  it("allows only same-origin MediaPipe scripts, model/WASM fetches and workers in production", () => {
    const policy = directives(buildContentSecurityPolicy({ development: false, analyticsEnabled: false }));
    expect(policy.get("script-src-elem")).toBe("'self' 'unsafe-inline'");
    expect(policy.get("connect-src")).toContain("'self'");
    expect(policy.get("connect-src")).not.toMatch(/cdn\.jsdelivr\.net|storage\.googleapis\.com/);
    expect(policy.get("worker-src")).toBe("'self' blob:");
    expect(policy.get("script-src")).toContain("'wasm-unsafe-eval'");
    expect(policy.get("script-src")).not.toContain("'unsafe-eval'");
    expect(policy.get("script-src-attr")).toBe("'none'");
  });

  it("allows the explicit analytics origin only when analytics is enabled", () => {
    const off = buildContentSecurityPolicy({ development: false, analyticsEnabled: false });
    const on = directives(buildContentSecurityPolicy({ development: false, analyticsEnabled: true }));
    expect(off).not.toContain("va.vercel-scripts.com");
    expect(on.get("script-src")).toContain("https://va.vercel-scripts.com");
    expect(on.get("script-src-elem")).toContain("https://va.vercel-scripts.com");
  });

  it("adds unsafe-eval only to the development script-src policy", () => {
    const development = directives(buildContentSecurityPolicy({ development: true, analyticsEnabled: false }));
    expect(development.get("script-src")).toContain("'unsafe-eval'");
    expect(development.get("script-src-elem")).not.toContain("'unsafe-eval'");
  });
});
