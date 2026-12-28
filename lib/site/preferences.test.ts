import { describe, expect, it } from "vitest";
import { parseCookieChoice, parseThemeChoice, resolveTheme, readPublicAttribution, isTrackablePublicPath, canLoadPublicAnalytics } from "./preferences";
import { escapeLikeQuery, validateSearchQuery } from "./search";

describe("site preferences", () => {
  it("falls back to system theme for invalid stored values", () => {
    expect(parseThemeChoice("nope")).toBe("system");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("accepts only known cookie choices", () => {
    expect(parseCookieChoice("optional")).toBe("optional");
    expect(parseCookieChoice("anything-else")).toBe("unset");
  });

  it("limits UTM attribution to bounded, allowlisted public values", () => {
    const values = readPublicAttribution(new URLSearchParams("utm_source=clinic&utm_campaign=demo%20week&password=secret"));
    expect(values).toEqual({ utm_source: "clinic", utm_campaign: "demo week" });
    expect(isTrackablePublicPath("/faq")).toBe(true);
    expect(isTrackablePublicPath("/patient")).toBe(false);
    expect(canLoadPublicAnalytics(true, "essential", "/")).toBe(false);
    expect(canLoadPublicAnalytics(true, "optional", "/therapist")).toBe(false);
    expect(canLoadPublicAnalytics(true, "optional", "/faq")).toBe(true);
    expect(canLoadPublicAnalytics(false, "optional", "/faq")).toBe(false);
  });
});

describe("site search validation", () => {
  it("bounds and rejects control or markup characters", () => {
    expect(validateSearchQuery("  shoulder ")).toBe("shoulder");
    expect(validateSearchQuery("x")).toBeNull();
    expect(validateSearchQuery("<script>")).toBeNull();
    expect(validateSearchQuery("a".repeat(81))).toBeNull();
    expect(validateSearchQuery(null)).toBeNull();
  });

  it("escapes PostgREST LIKE wildcards", () => {
    expect(escapeLikeQuery("ab%_\\cd")).toBe("ab\\%\\_\\\\cd");
  });
});
