"use client";

import { useSitePreferences } from "./preferences-provider";

export function ThemeControl() {
  const { theme, choice, setTheme } = useSitePreferences();
  const next = choice === "system" ? (theme === "dark" ? "light" : "dark") : choice === "dark" ? "light" : "system";
  const nextLabel = next === "system" ? "system" : `${next} mode`;
  return <button className="site-icon-button" type="button" onClick={() => setTheme(next)} aria-label={`Theme is ${choice}. Switch to ${nextLabel}`} title={`Theme is ${choice}; activate to switch to ${nextLabel}`}>
    <span aria-hidden="true">{theme === "dark" ? "☼" : "◐"}</span><span className="theme-control-label">{choice === "system" ? "System" : choice === "dark" ? "Dark" : "Light"}</span>
  </button>;
}
