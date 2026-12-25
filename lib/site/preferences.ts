export type ThemeChoice = "system" | "light" | "dark";
export type CookieChoice = "essential" | "optional" | "unset";

export const THEME_STORAGE_KEY = "kinora_theme_v1";
export const COOKIE_STORAGE_KEY = "kinora_cookie_choice_v1";
export const ATTRIBUTION_STORAGE_KEY = "kinora_public_attribution_v1";

export function parseThemeChoice(value: string | null): ThemeChoice {
  return value === "light" || value === "dark" ? value : "system";
}

export function parseCookieChoice(value: string | null): CookieChoice {
  return value === "essential" || value === "optional" ? value : "unset";
}

export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): "light" | "dark" {
  return choice === "system" ? (prefersDark ? "dark" : "light") : choice;
}

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
export type PublicAttribution = Partial<Record<(typeof UTM_KEYS)[number], string>>;

export function readPublicAttribution(params: URLSearchParams): PublicAttribution {
  const result: PublicAttribution = {};
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim().slice(0, 100);
    if (value && /^[\p{L}\p{N} ._-]+$/u.test(value)) result[key] = value;
  }
  return result;
}

export function isTrackablePublicPath(pathname: string): boolean {
  return pathname === "/" || pathname === "/faq" || pathname === "/privacy" || pathname === "/terms";
}

export function canLoadPublicAnalytics(configured: boolean, choice: CookieChoice, pathname: string): boolean {
  return configured && choice === "optional" && isTrackablePublicPath(pathname);
}
