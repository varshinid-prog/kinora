"use client";
import { useSitePreferences } from "./preferences-provider";
export function CookiePreferenceLink() { const { manageCookies } = useSitePreferences(); return <button type="button" className="footer-link-button" onClick={manageCookies}>Cookie choices</button>; }
