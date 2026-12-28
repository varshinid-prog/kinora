"use client";

import { useCallback, useMemo, useState } from "react";
import type { DigitalTwinProfile, ExerciseConstraints, ReferenceMotion } from "@/types/contracts";
import { DigitalTwinViewer } from "./digital-twin-viewer";
import { ReferenceMotionPlayer } from "@/components/movement-engine/reference-motion-player";
import { FullscreenRegion } from "@/components/ui/fullscreen-region";
import { playbackPosition, setPlaybackPosition, setPlaybackRunning, setPlaybackSpeed, type PlaybackClock } from "@/lib/motion/playback-clock";
import styles from "./synchronized-reference-twin.module.css";

export function SynchronizedReferenceTwin({ motion, profile, constraints, onCalibrate }: {
  motion: ReferenceMotion | null;
  profile: DigitalTwinProfile | null;
  constraints: ExerciseConstraints;
  onCalibrate: () => void;
}) {
  const clock = useMemo<PlaybackClock>(() => ({ anchorMs: 0, offsetMs: 0, durationMs: motion?.durationMs ?? 0, speed: 1, playing: false }), [motion?.durationMs]);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [view, setView] = useState<"side-by-side" | "overlay">("side-by-side");

  const setRunning = useCallback((next: boolean) => {
    const now = performance.now();
    if (next && playbackPosition(clock, now) >= clock.durationMs) setPlaybackPosition(clock, 0, now);
    setPlaybackRunning(clock, next, now);
    setPosition(playbackPosition(clock, now));
    setPlaying(clock.playing);
  }, [clock]);
  const onSeek = useCallback((value: number) => {
    const now = performance.now();
    setPlaybackRunning(clock, false, now);
    setPlaybackPosition(clock, value, now);
    setPosition(value);
    setPlaying(false);
  }, [clock]);
  const onSpeed = useCallback((value: number) => {
    const now = performance.now();
    const current = setPlaybackSpeed(clock, value, now);
    setSpeed(value);
    setPosition(current);
  }, [clock]);
  const sync = useMemo(() => ({ clock, playing, speed, positionMs: position,
    onPositionChange: setPosition, onPlaybackChange: setRunning, onSpeedChange: onSpeed }), [clock, playing, speed, position, setRunning, onSpeed]);
  const twinSync = useMemo(() => ({ clock, playing, positionMs: position, onPlaybackEnd: () => setRunning(false) }), [clock, playing, position, setRunning]);

  if (!motion) return <FullscreenRegion label="personalized patient movement model" className={styles.lesson}>
    <section className={styles.fallback} aria-label="Learn this movement"><h2>Movement reference unavailable</h2><p>Your therapist has not attached a validated reference to this exercise. You can still use the prescribed instructions and live assessment.</p>
      {!profile && <button type="button" className="auth-submit" onClick={onCalibrate}>Calibrate your body</button>}
      {profile && <DigitalTwinViewer profile={profile} constraints={constraints} manageFullscreen={false} />}
    </section>
  </FullscreenRegion>;

  return <FullscreenRegion label="Synchronized therapist reference and patient model" className={styles.lesson}>
    <div className={styles.heading}><div><p className="eyebrow">LEARN THE MOVEMENT</p><h2>Follow the therapist’s reference</h2><p>{motion.affectedSide === "bilateral" ? "Both anatomical arms" : `Anatomical ${motion.affectedSide} arm`} · reference and twin share one playback clock.</p></div>
      <div className={styles.viewToggle} role="group" aria-label="Reference display layout">
        <button type="button" aria-pressed={view === "side-by-side"} onClick={() => setView("side-by-side")}>Side by side</button>
        <button type="button" aria-pressed={view === "overlay"} onClick={() => setView("overlay")}>Stacked views</button>
      </div>
    </div>
    {!profile ? <div className={styles.unavailableComparison}>
      <section className={styles.panel} aria-label="Original therapist skeletal reference"><h3>Therapist reference · projected 2D · Anatomical {motion.affectedSide}</h3><ReferenceMotionPlayer motion={motion} manageFullscreen={false} comparisonLayout/></section>
      <div className={styles.calibrationNotice} role="status"><div><strong>Personalised model needs calibration</strong><p>Play the original 2D reference now. Calibrate from a comfortable neutral pose to unlock your proportional model and synchronized 3D playback.</p></div><button type="button" className="auth-submit" onClick={onCalibrate}>Calibrate your body</button></div>
    </div>
      : <div className={view === "side-by-side" ? styles.comparison : styles.comparisonFocus}>
        {view === "side-by-side" && <section className={styles.panel} aria-label="Original therapist skeletal reference"><h3>Therapist reference · projected 2D</h3><ReferenceMotionPlayer motion={motion} synchronized={sync} manageFullscreen={false} comparisonLayout/></section>}
        <section className={styles.panel} aria-label="Patient personalized proportional twin"><h3>Your calibrated movement model · anatomical {motion.affectedSide}</h3>
          <DigitalTwinViewer profile={profile} motion={motion} constraints={constraints} playing={playing} synchronized={twinSync} manageFullscreen={false} comparisonLayout />
        </section>
        {view === "overlay" && <section className={styles.panel}><h3>Original therapist reference</h3><ReferenceMotionPlayer motion={motion} synchronized={sync} manageFullscreen={false} comparisonLayout/></section>}
      </div>}
    {profile && <div className={styles.sharedControls} aria-label="Synchronized playback controls">
      <button type="button" className="auth-submit" onClick={() => setRunning(!playing)}>{playing ? "Pause both views" : position >= motion.durationMs ? "Replay both views" : "Play both views"}</button>
      <button type="button" className="text-button" onClick={() => { onSeek(0); }}>Replay from start</button>
      <label>Shared timeline <output>{(position / 1000).toFixed(1)} / {(motion.durationMs / 1000).toFixed(1)} s</output><input aria-label="Shared reference and twin playback position" type="range" min={0} max={motion.durationMs} value={position} onChange={(event) => onSeek(Number(event.target.value))}/></label>
      <label>Playback speed<select aria-label="Shared playback speed" value={speed} onChange={(event) => onSpeed(Number(event.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option><option value={2}>2×</option></select></label>
    </div>}
  </FullscreenRegion>;
}
