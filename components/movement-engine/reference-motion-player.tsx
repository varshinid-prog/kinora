"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReferenceMotion } from "@/types/contracts";
import { interpolateReference, REFERENCE_HEIGHT, REFERENCE_WIDTH, validateReferenceMotion } from "@/lib/motion/reference";
import { renderSkeleton } from "@/lib/pose/skeleton";
import cameraStyles from "@/components/pose/live-pose-tracker.module.css";
import styles from "./reference.module.css";

export function ReferenceMotionPlayer({ motion }: { motion: ReferenceMotion }) {
  const validation = useMemo(() => validateReferenceMotion(motion), [motion]);
  if (!validation.ok) return <p role="alert">Playback unavailable. {validation.message}</p>;
  return <ValidatedPlayer key={validation.motion.id} motion={validation.motion} />;
}

function ValidatedPlayer({ motion }: { motion: ReferenceMotion }) {
  const timelineId = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const cursor = useRef(0);
  const [position, setPosition] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const duration = motion.durationMs;
  function seek(value: number) {
    const time = Math.max(0, Math.min(duration, value));
    cursor.current = time;
    setPosition(time);
    setPlaying(false);
    if (canvas.current) {
      const sample = interpolateReference(motion, time);
      renderSkeleton(canvas.current, sample ? { timestampMs: sample.timestampMs, imageLandmarks: sample.landmarks, mirroredForDisplay: true } : null,
        REFERENCE_WIDTH, REFERENCE_HEIGHT);
    }
  }

  useEffect(() => {
    const draw = (time: number) => {
      const sample = interpolateReference(motion, time);
      if (canvas.current) renderSkeleton(canvas.current, sample
        ? { timestampMs: sample.timestampMs, imageLandmarks: sample.landmarks, mirroredForDisplay: true } : null,
      REFERENCE_WIDTH, REFERENCE_HEIGHT);
    };
    draw(cursor.current);
    if (!playing) return;
    const initial = cursor.current, started = performance.now();
    let animation = 0, lastPublish = -Infinity;
    function tick(now: number) {
      const time = Math.min(duration, initial + (now - started) * speed);
      cursor.current = time;
      draw(time);
      if (now - lastPublish >= 100 || time === duration) {
        setPosition(time);
        lastPublish = now;
      }
      if (time < duration) animation = requestAnimationFrame(tick);
      else setPlaying(false);
    }
    const hide = () => { setPosition(cursor.current); setPlaying(false); };
    const visibility = () => { if (document.hidden) hide(); };
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", visibility);
    animation = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animation);
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [motion, duration, speed, playing]);

  return <section className={styles.player} aria-label="Reference skeletal playback">
    <div className={cameraStyles.cameraHeading}><h2>Skeletal playback</h2><span className={cameraStyles.mirrorLabel}>Mirrored · pose only</span></div>
    <div className={cameraStyles.surface}><canvas ref={canvas} width={REFERENCE_WIDTH} height={REFERENCE_HEIGHT} className={cameraStyles.overlay} role="img" aria-label="Mirrored recorded skeletal reference" /></div>
    <div className={styles.timeline}>
      <label htmlFor={timelineId}>Playback position</label>
      <output>{(position / 1000).toFixed(1)}s / {(duration / 1000).toFixed(1)}s</output>
      <input id={timelineId} type="range" min={0} max={duration} step={1} value={Math.round(position)} onChange={(e) => seek(Number(e.target.value))} />
    </div>
    <div className={cameraStyles.controls}>
      <button type="button" className={cameraStyles.primary} onClick={() => {
        if (playing) { setPosition(cursor.current); setPlaying(false); }
        else {
          if (cursor.current >= duration) { cursor.current = 0; setPosition(0); }
          setPlaying(true);
        }
      }}>{playing ? "Pause playback" : position >= duration ? "Replay" : "Play reference"}</button>
      <button type="button" className={cameraStyles.secondary} onClick={() => seek(0)}>Restart</button>
      <label className={styles.speed}>Speed
        <select aria-label="Playback speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
          <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option><option value={2}>2×</option>
        </select>
      </label>
    </div>
    <p className={cameraStyles.description}>{motion.frames.length} sampled poses · {motion.affectedSide === "bilateral" ? "Both arms" : `Anatomical ${motion.affectedSide}`} · projected 2D reference, not a clinical measurement.</p>
  </section>;
}
