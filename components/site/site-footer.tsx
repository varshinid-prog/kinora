"use client";

import Link from "next/link";
import { PRODUCT_NAME } from "@/lib/brand";
import { useSitePreferences } from "./preferences-provider";

export function SiteFooter() {
  const { manageCookies } = useSitePreferences();
  return <footer className="site-footer"><div className="site-footer-main"><div><Link className="footer-wordmark" href="/">{PRODUCT_NAME}</Link><p>Therapist-guided movement practice, built as a prototype.</p></div><nav aria-label="Footer navigation"><Link href="/faq">FAQ</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/search">Search</Link><button type="button" className="footer-link-button" onClick={manageCookies}>Cookie choices</button></nav></div><div className="site-footer-note"><span>Prototype · Not for emergency use</span><span>© {new Date().getFullYear()} Kinora</span></div></footer>;
}
