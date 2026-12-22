import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCT_WORDMARK } from "@/lib/brand";
import { LivePoseTracker } from "@/components/pose/live-pose-tracker";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Movement tracker",
  robots: { index: false, follow: false },
};

export default function MovementDevPage() {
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
        <h1 id="movement-title">Live movement tracker</h1>
        <p>Face the camera with your upper body in frame to inspect live pose landmarks and experimental shoulder elevation estimates.</p>
      </section>
      <LivePoseTracker />
      <p className={styles.notice}>Prototype testing only. These measurements are view-dependent and are not clinically validated. Exercise assessment, repetitions and prescribed limits are not implemented on this screen.</p>
    </main>
  );
}
