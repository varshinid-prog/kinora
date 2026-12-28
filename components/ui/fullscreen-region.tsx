"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./fullscreen-region.module.css";
import { fullscreenButtonLabel, fullscreenIsActive } from "@/lib/ui/fullscreen-state";

export function FullscreenRegion({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  const region = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const nativeActive = useRef(false);
  const [active, setActive] = useState(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const sync = () => {
      const inside = !!region.current && document.fullscreenElement === region.current;
      setActive(fullscreenIsActive(inside, fallback));
      if (nativeActive.current && !inside && !fallback) toggle.current?.focus({ preventScroll: true });
      nativeActive.current = inside;
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [fallback]);

  useEffect(() => {
    if (!fallback) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); setFallback(false); setActive(false); requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true })); }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [fallback]);

  async function changeFullscreen() {
    const element = region.current;
    if (!element) return;
    if (fallback) { setFallback(false); setActive(false); requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true })); return; }
    if (document.fullscreenElement === element) {
      await document.exitFullscreen().catch(() => setFallback(false));
      return;
    }
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => undefined);
    try {
      if (!element.requestFullscreen) throw new Error("Fullscreen is unavailable");
      await element.requestFullscreen({ navigationUI: "hide" });
    } catch {
      setFallback(true);
      setActive(true);
      requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }));
    }
  }

  return <div ref={region} className={`${styles.region} ${active ? styles.active : ""} ${fallback ? styles.fallback : ""} ${className}`} data-fullscreen-active={active ? "true" : undefined} data-fullscreen-fallback={fallback ? "true" : undefined} tabIndex={-1} aria-label={label}>
    <button ref={toggle} className={styles.toggle} type="button" onClick={() => void changeFullscreen()} aria-label={fullscreenButtonLabel(active, label)} title={active ? "Minimise view" : "View fullscreen"}>
      {active ? <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 3v5H3M16 3v5h5M3 16h5v5m8 0v-5h5"/></svg> : <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 8V3h5m8 0h5v5M21 16v5h-5M8 21H3v-5"/></svg>}
      <span>{active ? "Minimise" : "Fullscreen"}</span>
    </button>
    {children}
  </div>;
}
