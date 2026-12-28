"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PRODUCT_WORDMARK } from "@/lib/brand";
import { ThemeControl } from "./theme-control";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && open) { setOpen(false); toggleRef.current?.focus(); } };
    const onOutside = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onOutside); };
  }, [open]);
  return <header className="site-header"><div className="site-header-inner" ref={menuRef}>
    <Link className="brand site-brand" href="/" aria-label="Kinora home"><span className="brand-mark" aria-hidden="true">k</span><span>{PRODUCT_WORDMARK}</span></Link>
    <button ref={toggleRef} className="menu-toggle" type="button" aria-expanded={open} aria-controls="public-navigation" onClick={() => setOpen((value) => !value)}><span className="menu-toggle-icon" aria-hidden="true">{open ? "×" : "☰"}</span><span>{open ? "Close" : "Menu"}</span></button>
    <nav id="public-navigation" className={`site-nav${open ? " is-open" : ""}`} aria-label="Main navigation">
      <Link href="/faq" onClick={() => setOpen(false)}>How it works</Link><Link href="/search" onClick={() => setOpen(false)}>Search</Link><Link href="/privacy" onClick={() => setOpen(false)}>Privacy</Link>
      <ThemeControl /><Link className="site-login" href="/login" onClick={() => setOpen(false)}>Sign in</Link>
    </nav>
  </div></header>;
}
