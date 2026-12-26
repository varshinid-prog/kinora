import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PRODUCT_WORDMARK } from "@/lib/brand";
import { DemoMovementSession } from "@/components/movement-engine/demo-session";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Movement assessment",
  robots: { index: false, follow: false },
};

export default function MovementDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className={styles.page}>
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Kinora home">
          <span className="brand-mark" aria-hidden="true">k</span>
          <span>{PRODUCT_WORDMARK}</span>
        </Link>
        <span className={styles.devLabel}>Development · Movement engine</span>
      </header>
      <section className={styles.intro} aria-labelledby="movement-title">
        <h1 id="movement-title">Shoulder movement assessment</h1>
        <p>Test the confidence-aware abduction workflow with a fictional prescription.</p>
        <p><Link href="/dev/movement/reference">Open reference motion capture</Link></p>
      </section>
      <DemoMovementSession />
      <p className={styles.notice}>Prototype testing only. These measurements are view-dependent and are not clinically validated. Reference capture is available in the separate development view. Patient-specific retargeting and visual target guidance are available only through an assigned exercise with a valid calibration.</p>
    </main>
  );
}
