"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReferenceMotion } from "@/types/contracts";
import { interpolateReference, validateReferenceMotion } from "@/lib/motion/reference";
import { DISPLAYED_JOINTS, SKELETON_CONNECTIONS } from "@/lib/pose/skeleton";
import { stableSkeletonViewBox, updateSkeletonSvg } from "@/lib/pose/skeleton-svg";
import cameraStyles from "@/components/pose/live-pose-tracker.module.css";
import { playbackPosition, setPlaybackPosition, type PlaybackClock } from "@/lib/motion/playback-clock";
import { FullscreenRegion } from "@/components/ui/fullscreen-region";
import styles from "./reference.module.css";

interface SynchronizedPlayback {
  clock: PlaybackClock;
  playing: boolean;
  speed: number;
  positionMs: number;
  onPositionChange: (positionMs: number) => void;
  onPlaybackChange: (playing: boolean) => void;
  onSpeedChange: (speed: number) => void;
}

export function ReferenceMotionPlayer({ motion, synchronized, manageFullscreen = true, comparisonLayout = false }: { motion: ReferenceMotion; synchronized?: SynchronizedPlayback; manageFullscreen?: boolean; comparisonLayout?: boolean }) {
  const validation = useMemo(() => validateReferenceMotion(motion), [motion]);
  if (!validation.ok) return <p role="alert">Playback unavailable. {validation.message}</p>;
  return <ValidatedPlayer key={validation.motion.id} motion={validation.motion} synchronized={synchronized} manageFullscreen={manageFullscreen} comparisonLayout={comparisonLayout} />;
}

function ValidatedPlayer({ motion, synchronized, manageFullscreen, comparisonLayout }: { motion: ReferenceMotion; synchronized?: SynchronizedPlayback; manageFullscreen: boolean; comparisonLayout: boolean }) {
  const timelineId = useId();
  const svg = useRef<SVGSVGElement>(null);
  const synchronizedRef = useRef(synchronized);
  useEffect(() => { synchronizedRef.current = synchronized; }, [synchronized]);
  const cursor = useRef(0);
  const [position, setPosition] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const duration = motion.durationMs;
  const viewBox = useMemo(() => stableSkeletonViewBox(motion), [motion]);
  const viewBoxValue = `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`;
  const draw = useCallback((time: number) => {
    const sample = interpolateReference(motion, time);
    if (svg.current) updateSkeletonSvg(svg.current, sample ?? null, viewBox, true);
  }, [motion, viewBox]);
  function seek(value: number) {
    const time = Math.max(0, Math.min(duration, value));
    cursor.current = time;
    setPosition(time);
    if (synchronized) {
      setPlaybackPosition(synchronized.clock, time, performance.now());
      synchronized.onPositionChange(time);
      synchronized.onPlaybackChange(false);
    } else setPlaying(false);
    draw(time);
  }

  useEffect(() => {
    draw(cursor.current);
    const initialSync = synchronizedRef.current;
    const isPlaying = initialSync?.playing ?? playing;
    if (!isPlaying) {
      if (initialSync) {
        cursor.current = playbackPosition(initialSync.clock, performance.now());
        draw(cursor.current);
      }
      return;
    }
    const initial = initialSync ? playbackPosition(initialSync.clock, performance.now()) : cursor.current, started = performance.now();
    let animation = 0, lastPublish = -Infinity;
    function tick(now: number) {
      const liveSync = synchronizedRef.current;
      const time = liveSync ? playbackPosition(liveSync.clock, now) : Math.min(duration, initial + (now - started) * speed);
      cursor.current = time;
      draw(time);
      if (now - lastPublish >= 100 || time === duration) {
        setPosition(time);
        liveSync?.onPositionChange(time);
        lastPublish = now;
      }
      if (time < duration) animation = requestAnimationFrame(tick);
      else if (liveSync) liveSync.onPlaybackChange(false);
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
  }, [motion, duration, speed, playing, synchronized?.clock, synchronized?.playing, synchronized?.speed, viewBox, draw]);

  const isPlaying = synchronized?.playing ?? playing;
  const currentPosition = synchronized?.positionMs ?? position;

  const player = <section className={styles.player} aria-label="Reference skeletal playback">
    <div className={styles.playerHeading}><h2>Skeletal playback</h2><span>Mirrored · pose only</span></div>
    <div className={`${styles.surface} ${comparisonLayout ? "kinora-comparison-stage" : ""}`}>
      <svg ref={svg} className={styles.skeleton} viewBox={viewBoxValue} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mirrored recorded skeletal reference">
        {SKELETON_CONNECTIONS.map(([from, to]) => <line key={`outer-${from}-${to}`} data-bone-outer={`${from}:${to}`} aria-hidden="true" />)}
        {SKELETON_CONNECTIONS.map(([from, to]) => <line key={`inner-${from}-${to}`} data-bone-inner={`${from}:${to}`} aria-hidden="true" />)}
        {Array.from(DISPLAYED_JOINTS).map((name) => <circle key={name} data-joint={name} r=".008" aria-hidden="true" />)}
      </svg>
    </div>
    <div className={`${styles.timeline} ${synchronized ? styles.syncedControls : ""}`}>
      <label htmlFor={timelineId}>Playback position</label>
      <output>{(currentPosition / 1000).toFixed(1)}s / {(duration / 1000).toFixed(1)}s</output>
      <input id={timelineId} type="range" min={0} max={duration} step={1} value={Math.round(currentPosition)} onChange={(e) => seek(Number(e.target.value))} />
    </div>
    <div className={`${cameraStyles.controls} ${synchronized ? styles.syncedControls : ""}`}>
      <button type="button" className={cameraStyles.primary} onClick={() => {
        if (isPlaying) {
          setPosition(cursor.current);
          if (synchronized) synchronized.onPlaybackChange(false);
          else setPlaying(false);
        }
        else {
          if (currentPosition >= duration) { cursor.current = 0; setPosition(0); seek(0); }
          if (synchronized) synchronized.onPlaybackChange(true); else setPlaying(true);
        }
      }}>{isPlaying ? "Pause playback" : currentPosition >= duration ? "Replay" : "Play reference"}</button>
      <button type="button" className={cameraStyles.secondary} onClick={() => seek(0)}>Restart</button>
      <label className={styles.speed}>Speed
        <select aria-label="Playback speed" value={synchronized?.speed ?? speed} onChange={(event) => synchronized ? synchronized.onSpeedChange(Number(event.target.value)) : setSpeed(Number(event.target.value))}>
          <option value={0.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option><option value={2}>2×</option>
        </select>
      </label>
    </div>
    <p className={styles.description}>{motion.frames.length} sampled poses · {motion.affectedSide === "bilateral" ? "Both arms" : `Anatomical ${motion.affectedSide}`} · projected 2D reference, not a clinical measurement.</p>
  </section>;
  return manageFullscreen ? <FullscreenRegion label="therapist reference playback" className={styles.fullscreen}>{player}</FullscreenRegion> : player;
}
