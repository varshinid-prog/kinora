"use client";

import { useEffect, useRef, useState } from "react";
import type { DigitalTwinProfile, MovementIntegrationError, PatientCalibrationProps } from "@/types/contracts";
import { ProportionCalibrator, type CalibrationProgress } from "@/lib/twin/calibration";
import { createBrowserTracker } from "@/lib/pose/browser-tracker";
import { INITIAL_SNAPSHOT, type LiveTracker, type TrackerSnapshot } from "@/lib/pose/live-tracker";
import { renderSkeleton } from "@/lib/pose/skeleton";
import { FullscreenRegion } from "@/components/ui/fullscreen-region";
import styles from "./patient-calibration.module.css";

export function PatientCalibration({ patientId, onComplete, onError }: PatientCalibrationProps) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tracker = useRef<LiveTracker | null>(null);
  const calibrator = useRef<ProportionCalibrator | null>(null);
  const [camera, setCamera] = useState<TrackerSnapshot>(INITIAL_SNAPSHOT);
  const [progress, setProgress] = useState<CalibrationProgress>({ status: "collecting", accepted: 0, required: 20, message: "Start camera calibration when you are ready." });
  const [draft, setDraft] = useState<DigitalTwinProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const active = camera.stage === "requesting-camera" || camera.stage === "loading-model" || camera.stage === "running";
  const visible = camera.stage === "loading-model" || camera.stage === "running";

  useEffect(() => {
    const stop = () => tracker.current?.stop();
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      tracker.current?.dispose();
      tracker.current = null;
    };
  }, []);

  function start() {
    if (!video.current || !canvas.current || active || saving) return;
    calibrator.current = new ProportionCalibrator(patientId);
    setDraft(null);
    setMessage("");
    setProgress({ status: "collecting", accepted: 0, required: 20, message: "Stand facing the camera with both shoulders, hips, elbows and wrists visible. Keep your arms relaxed at your sides." });
    tracker.current ??= createBrowserTracker(video.current, {
      onSnapshot: setCamera,
      onFrame(frame, width, height) {
        if (canvas.current) renderSkeleton(canvas.current, frame, width, height);
        if (!frame) return;
        const next = calibrator.current?.add(frame, width, height);
        if (next) setProgress(next);
        const completed = calibrator.current?.result();
        if (completed?.ok) {
          setDraft(completed.profile);
          setProgress({ status: "collecting", accepted: completed.profile.proportions.sampleCount, required: completed.profile.proportions.sampleCount, message: "Stable pose recorded. Review and save your proportion profile." });
          tracker.current?.stop();
        }
      },
      onError(problem) {
        setMessage(problem.message);
        setCamera((current) => ({ ...current, stage: "error", error: problem }));
        try { onError?.(problem); } catch { /* host callback must not interrupt cleanup */ }
      },
    });
    void tracker.current.start();
  }

  function stop() {
    tracker.current?.stop();
    setMessage("Calibration paused. Your camera has been turned off.");
  }

  function cancel() {
    tracker.current?.stop();
    calibrator.current = null;
    setDraft(null);
    setProgress({ status: "collecting", accepted: 0, required: 20, message: "Calibration cancelled. Start again whenever you are ready." });
    setMessage("Calibration cancelled. Your camera is off; any unsaved sample draft was discarded.");
  }

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setMessage("Saving your proportion profile…");
    try {
      await onComplete(draft);
      setMessage("Calibration saved. Your personalised proportion model is ready.");
      setDraft(null);
    } catch (cause) {
      const problem: MovementIntegrationError = { code: "calibration_failed", message: cause instanceof Error ? cause.message : "Calibration could not be saved. Retry when your connection is available.", recoverable: true };
      setMessage(problem.message);
      try { onError?.(problem); } catch { /* host callback must not interrupt retry */ }
    } finally { setSaving(false); }
  }

  const status = camera.stage === "requesting-camera" ? "Waiting for camera permission"
    : camera.stage === "loading-model" ? "Loading pose model"
      : camera.stage === "error" ? camera.error?.code === "model_load_failed" ? "Pose model unavailable" : "Calibration camera unavailable"
        : camera.stage === "running" ? "Collecting stable pose samples"
          : draft ? "Ready to save" : "Camera off";

  return <FullscreenRegion label="patient camera calibration" className={styles.fullscreen}><section className={styles.calibration} aria-label="Patient proportion calibration">
    <div className={styles.copy}>
      <p className="eyebrow">PERSONALISED MOVEMENT PROFILE</p>
      <h2>Find a comfortable neutral position</h2>
      <p>Face the camera at shoulder height. Keep your shoulders, hips, elbows and wrists in view, stand naturally, and let both arms rest at your sides. Kinora uses repeated pose samples to estimate relative proportions only.</p>
      <p className={styles.limit}>No body dimensions are measured. Camera frames stay on this device and are not saved.</p>
    </div>
    <div className={styles.camera}>
      <div className={styles.surface}>
        <video ref={video} className={styles.video} autoPlay playsInline muted aria-label="Mirrored calibration camera preview" />
        <canvas ref={canvas} className={styles.overlay} aria-hidden="true" />
        {!visible && <div className={styles.placeholder}><strong>{camera.stage === "requesting-camera" ? "Waiting for camera access" : "Camera is off"}</strong><span>Start calibration to check framing and collect pose-only samples.</span></div>}
      </div>
      <div className={styles.actions}>
        <button type="button" className="auth-submit" onClick={start} disabled={active || saving || !!draft}>{camera.stage === "error" ? camera.error?.code === "model_load_failed" ? "Retry pose model" : "Retry camera" : "Start calibration"}</button>
        <button type="button" className="text-button" onClick={stop} disabled={!active}>Stop camera</button>
        <button type="button" className="text-button" onClick={cancel} disabled={saving}>Cancel calibration</button>
        {draft && <button type="button" className="auth-submit" onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : "Save calibration"}</button>}
        {draft && <button type="button" className="text-button" onClick={start} disabled={saving}>Retake</button>}
      </div>
    </div>
    <div className={styles.status} role={message ? "status" : "status"} aria-live="polite" aria-atomic="true">
      <strong>{status}</strong>
      <span>{message || progress.message}</span>
      <span>Tracking quality: {camera.stage === "running" ? `${camera.tracking.status} · ${Math.round(camera.tracking.confidence * 100)}% required-joint confidence` : "Not measuring"}</span>
      {progress.status !== "ready" && <><span>Reliable neutral samples: {Math.min(progress.accepted, progress.required)} of {progress.required}</span>
        {camera.stage === "running" && <progress value={Math.min(progress.accepted, progress.required)} max={progress.required} aria-label="Reliable calibration samples collected" />}</>}
      {camera.stage === "error" && camera.error && <p role="alert">{camera.error.message}</p>}
    </div>
    <p className={styles.disclaimer}>This proportional model is a simplified visual aid, not an anatomical reconstruction or clinical measurement.</p>
  </section></FullscreenRegion>;
}
