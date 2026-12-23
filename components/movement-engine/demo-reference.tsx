"use client";

import { useState } from "react";
import type { AffectedSide, ReferenceMotion } from "@/types/contracts";
import { makeSyntheticReference } from "@/lib/motion/synthetic-demo";
import { MotionRecorder } from "./motion-recorder";
import { ReferenceMotionPlayer } from "./reference-motion-player";
import cameraStyles from "@/components/pose/live-pose-tracker.module.css";
import styles from "./reference.module.css";

export function DemoReference() {
  const [side, setSide] = useState<AffectedSide>("left");
  const [mode, setMode] = useState<"capture" | "synthetic" | null>(null);
  const [accepted, setAccepted] = useState<ReferenceMotion | null>(null);
  return <>
    <div className={styles.setup}>
      <label>Demonstrated side<select className={styles.side} disabled={mode !== null} value={side} onChange={(event) => setSide(event.target.value as AffectedSide)}>
        <option value="left">Left</option><option value="right">Right</option><option value="bilateral">Both arms</option>
      </select></label>
      {!mode ? <>
        <button type="button" className={cameraStyles.primary + " " + styles.demoButton} onClick={() => setMode("capture")}>Open recorder</button>
        <button type="button" className={cameraStyles.secondary + " " + styles.demoButton} onClick={() => setMode("synthetic")}>Show synthetic playback</button>
      </> : <button type="button" className={cameraStyles.secondary + " " + styles.demoButton} onClick={() => { setMode(null); setAccepted(null); }}>Change test</button>}
    </div>
    {mode === "capture" && <MotionRecorder key={side} exerciseType="shoulder_abduction" affectedSide={side} onRecordingComplete={setAccepted} />}
    {mode === "synthetic" && <>
      <p className={cameraStyles.description}>Synthetic example motion; no webcam input, patient data or acceptance callback.</p>
      <ReferenceMotionPlayer motion={makeSyntheticReference(side)} />
    </>}
    {accepted && <details className={styles.demoResult}><summary>Inspect last accepted reference JSON (local only)</summary><pre>{JSON.stringify(accepted, null, 2)}</pre></details>}
  </>;
}
