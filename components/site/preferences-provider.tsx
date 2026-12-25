"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { COOKIE_STORAGE_KEY, THEME_STORAGE_KEY, parseCookieChoice, parseThemeChoice, resolveTheme, isTrackablePublicPath, canLoadPublicAnalytics, type CookieChoice, type ThemeChoice } from "@/lib/site/preferences";

type PreferencesContextValue = { theme: "light" | "dark"; choice: "system" | "light" | "dark"; setTheme: (choice: "system" | "light" | "dark") => void; manageCookies: () => void };
const PreferencesContext = createContext<PreferencesContextValue | null>(null);
const PREFERENCE_EVENT = "kinora-preferences-change";
let memoryThemeChoice: ThemeChoice = "system";
let memoryCookieChoice: CookieChoice = "unset";
function subscribePreferences(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(PREFERENCE_EVENT, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(PREFERENCE_EVENT, callback); };
}
function getThemeSnapshot(): ThemeChoice { if (typeof window === "undefined") return "system"; try { memoryThemeChoice = parseThemeChoice(localStorage.getItem(THEME_STORAGE_KEY)); } catch { /* Keep this tab's in-memory preference when storage is blocked. */ } return memoryThemeChoice; }
function getConsentSnapshot(): CookieChoice { if (typeof window === "undefined") return "unset"; try { memoryCookieChoice = parseCookieChoice(localStorage.getItem(COOKIE_STORAGE_KEY)); } catch { /* Consent remains in memory for this tab if storage is blocked. */ } return memoryCookieChoice; }
function getDarkPreference() { return typeof window !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches; }

export function useSitePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("Site preferences are unavailable");
  return value;
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const choice = useSyncExternalStore<ThemeChoice>(subscribePreferences, getThemeSnapshot, () => "system");
  const consent = useSyncExternalStore<CookieChoice>(subscribePreferences, getConsentSnapshot, () => "unset");
  const theme = resolveTheme(choice, useSyncExternalStore((callback) => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", callback);
    return () => media.removeEventListener("change", callback);
  }, getDarkPreference, () => false));
  const showConsent = consent === "unset";
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setTheme = useCallback((next: "system" | "light" | "dark") => {
    memoryThemeChoice = next;
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* This session can still use the selected theme. */ }
    window.dispatchEvent(new Event(PREFERENCE_EVENT));
  }, []);
  const saveConsent = useCallback((next: "essential" | "optional") => {
    memoryCookieChoice = next;
    try { localStorage.setItem(COOKIE_STORAGE_KEY, next); } catch { /* Consent applies for this tab when persistence is blocked. */ }
    window.dispatchEvent(new Event(PREFERENCE_EVENT));
  }, []);
  const manageCookies = useCallback(() => {
    memoryCookieChoice = "unset";
    try { localStorage.removeItem(COOKIE_STORAGE_KEY); } catch { /* The preference can be changed in memory. */ }
    window.dispatchEvent(new Event(PREFERENCE_EVENT));
  }, []);
  const value = useMemo(() => ({ theme, choice, setTheme, manageCookies }), [theme, choice, setTheme, manageCookies]);
  const analyticsEnabled = canLoadPublicAnalytics(process.env.NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS === "true", consent, pathname);

  return <PreferencesContext.Provider value={value}>
    {children}
    {showConsent && <aside className="cookie-banner" aria-label="Cookie preferences">
      <div><strong>Cookie choices</strong><p>Essential storage keeps sign-in and security working. Optional analytics can measure public website visits. Movement, account and clinical workspace pages are never sent to analytics.</p><a href="/privacy">Read the privacy draft</a></div>
      <div className="cookie-actions"><button type="button" className="button button-secondary" onClick={() => saveConsent("essential")}>Reject optional</button><button type="button" className="button button-primary" onClick={() => saveConsent("optional")}>Accept optional</button></div>
    </aside>}
    {analyticsEnabled && <Analytics />}
    {consent === "optional" && isTrackablePublicPath(pathname) && <AttributionCapture pathname={pathname} />}
  </PreferencesContext.Provider>;
}

function AttributionCapture({ pathname }: { pathname: string }) {
  useEffect(() => {
    if (!isTrackablePublicPath(pathname)) return;
    import("@/lib/site/preferences").then(({ readPublicAttribution, ATTRIBUTION_STORAGE_KEY }) => {
      const values = readPublicAttribution(new URLSearchParams(window.location.search));
      if (Object.keys(values).length) { try { sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(values)); } catch { /* Attribution is optional and never blocks the page. */ } }
    }).catch(() => undefined);
  }, [pathname]);
  return null;
}
