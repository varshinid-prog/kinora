import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PRODUCT_WORDMARK } from "@/lib/brand";
import { DemoReference } from "@/components/movement-engine/demo-reference";
import styles from "../page.module.css";

export const metadata: Metadata = { title: "Reference motion capture", robots: { index: false, follow: false } };

export default function ReferenceDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <main className={styles.page}>
    <header className="topbar">
      <Link className="brand" href="/" aria-label="Kinora home"><span className="brand-mark" aria-hidden="true">k</span><span>{PRODUCT_WORDMARK}</span></Link>
      <span className={styles.devLabel}>Development · Reference motion</span>
    </header>
    <section className={styles.intro}>
      <Link href="/dev/movement">Back to movement assessment</Link>
      <h1>Reference motion capture</h1>
      <p>Record one front-view shoulder abduction and review the skeletal playback. Development testing only; no real patient data or server storage.</p>
    </section>
    <DemoReference />
    <p className={styles.notice}>Reference geometry is projected 2D, not a clinically validated model. A therapist must review it before assignment. In the patient workspace, a valid calibration enables relative-proportion retargeting and phase-aligned visual guidance within prescription limits; Kinora does not calculate a numeric comparison score.</p>
  </main>;
}
