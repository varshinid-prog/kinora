"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserTracker } from "@/lib/pose/browser-tracker";
import { INITIAL_SNAPSHOT, type LiveTracker, type TrackerSnapshot } from "@/lib/pose/live-tracker";
import { renderSkeleton } from "@/lib/pose/skeleton";
import styles from "./live-pose-tracker.module.css";

function statusFor(snapshot: TrackerSnapshot): string {
  switch (snapshot.stage) {
    case "idle": return "Camera off";
    case "requesting-camera": return "Waiting for camera permission";
    case "loading-model": return "Loading pose model";
    case "error": return "Tracker unavailable";
    case "running":
      return snapshot.tracking.status === "ready" ? "Tracking ready"
        : snapshot.tracking.status === "limited" ? "Assessment paused" : "Tracking lost";
  }
}

function degrees(value: number | null): string {
  return value === null ? "—" : `${Math.round(value)}°`;
}

export function LivePoseTracker() {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const controller = useRef<LiveTracker | null>(null);
  const [snapshot, setSnapshot] = useState(INITIAL_SNAPSHOT);
  const isActive = snapshot.stage === "requesting-camera" || snapshot.stage === "loading-model" || snapshot.stage === "running";
  const cameraVisible = snapshot.stage === "loading-model" || snapshot.stage === "running";
  const ready = snapshot.stage === "running" && snapshot.tracking.status === "ready";
  const status = statusFor(snapshot);
  const guidance = snapshot.stage === "error" ? snapshot.error?.message
    : snapshot.stage === "requesting-camera" ? "Approve browser camera access to continue."
      : snapshot.stage === "loading-model" ? "Downloading and initializing the pose model. You can stop at any time."
        : snapshot.stage === "running" ? snapshot.tracking.message ?? "Keep facing the camera with shoulders, elbows and hips in view."
          : "Start the camera when you are ready to test tracking.";

  useEffect(() => {
    const stop = () => controller.current?.stop();
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);

  function start() {
    if (!video.current || !canvas.current) return;
    controller.current ??= createBrowserTracker(video.current, {
      onSnapshot: setSnapshot,
      onFrame(frame, width, height) {
        if (canvas.current) renderSkeleton(canvas.current, frame, width, height);
      },
    });
    void controller.current.start();
  }

  return (
    <section className={styles.tracker} aria-label="Live pose tracking">
      <div className={styles.cameraColumn}>
        <div className={styles.cameraHeading}>
          <h2>Camera preview</h2>
          <span className={styles.mirrorLabel}>Mirrored</span>
        </div>
        <div className={styles.controls}>
          <button type="button" className={styles.primary} onClick={start} disabled={isActive}>
            {snapshot.stage === "error" ? "Retry camera" : "Start camera"}
          </button>
          <button type="button" className={styles.secondary} onClick={() => controller.current?.stop()} disabled={!isActive}>
            Stop camera
          </button>
        </div>
        <div className={styles.surface}>
          <video ref={video} className={styles.video} autoPlay playsInline muted aria-label="Mirrored live camera preview" />
          <canvas ref={canvas} className={styles.overlay} aria-hidden="true" />
          {!cameraVisible && (
            <div className={styles.placeholder}>
              <span className={styles.cameraIcon} aria-hidden="true">◉</span>
              <strong>{snapshot.stage === "requesting-camera" ? "Waiting for camera access" : "Camera is off"}</strong>
              <span>Video will appear here when available.</span>
            </div>
          )}
        </div>
        <p className={styles.privacy}>Camera frames are processed on this device. Video is not uploaded or recorded.</p>
      </div>

      <div className={styles.readings}>
        <div className={styles.status} data-ready={ready} role="status" aria-live="polite" aria-atomic="true">
          <p className={styles.statusTitle}><span aria-hidden="true" className={styles.dot} />{status}</p>
          <p className={styles.description}>{guidance}</p>
        </div>

        <div className={styles.measurement}>
          <h2>Shoulder elevation</h2>
          <p className={styles.description}>Projected angle relative to your torso.</p>
          <dl className={styles.angleGrid}>
            <div>
              <dt>Anatomical left</dt>
              <dd>{degrees(snapshot.leftDegrees)}</dd>
            </div>
            <div>
              <dt>Anatomical right</dt>
              <dd>{degrees(snapshot.rightDegrees)}</dd>
            </div>
          </dl>
          <p className={styles.description}>0° arm down · 90° arm level · 180° overhead</p>
        </div>

        <dl className={styles.diagnostics}>
          <div>
            <dt>Tracking confidence</dt>
            <dd>{snapshot.stage === "running" ? `${Math.round(snapshot.tracking.confidence * 100)}%` : "—"}</dd>
          </div>
          <div>
            <dt>Inference rate</dt>
            <dd>{snapshot.inferenceFps === null ? "—" : `${snapshot.inferenceFps.toFixed(1)} FPS`}</dd>
          </div>
        </dl>
        <p className={styles.description}>Confidence reflects the weakest required landmark, not clinical accuracy. Angles are hidden when tracking is insufficient.</p>
      </div>
    </section>
  );
}
