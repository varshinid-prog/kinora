"use client";

import { useState } from "react";

export function CopySectionLink({ sectionId }: { sectionId: string }) {
  const [status, setStatus] = useState("");
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#${sectionId}`);
      setStatus("Link copied");
    } catch {
      setStatus("Could not copy. Use your browser address bar to share this section.");
    }
  }
  return <span className="copy-section"><button type="button" className="copy-section-button" onClick={copyLink}>Copy section link</button><span className="sr-only" role="status" aria-live="polite">{status}</span></span>;
}
