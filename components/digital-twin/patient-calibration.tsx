"use client";

import { useEffect, useRef, useState } from "react";
import type { DigitalTwinProfile, MovementIntegrationError, PatientCalibrationProps } from "@/types/contracts";
import { CALIBRATION_MIN_FRAMES, ProportionCalibrator, type CalibrationProgress } from "@/lib/twin/calibration";
import { createBrowserTracker } from "@/lib/pose/browser-tracker";
import { INITIAL_SNAPSHOT, type LiveTracker, type TrackerSnapshot } from "@/lib/pose/live-tracker";
import { renderSkeleton } from "@/lib/pose/skeleton";
import { FullscreenRegion } from "@/components/ui/fullscreen-region";
import styles from "./patient-calibration.module.css";

const INITIAL_CALIBRATION_PROGRESS: CalibrationProgress = { status: "collecting", accepted: 0, required: CALIBRATION_MIN_FRAMES, message: "Start camera calibration when you are ready." };

export function PatientCalibration({ patientId, onComplete, onError }: PatientCalibrationProps) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tracker = useRef<LiveTracker | null>(null);
  const calibrator = useRef<ProportionCalibrator | null>(null);
  const completionReported = useRef(false);
  const lastSampleTrace = useRef({ accepted: 0, lastRejectedAt: -Infinity });
  const lastReasonUpdateAt = useRef(-Infinity);
  const previousStage = useRef("idle");
  const progressRef = useRef<CalibrationProgress>(INITIAL_CALIBRATION_PROGRESS);
  const [camera, setCamera] = useState<TrackerSnapshot>(INITIAL_SNAPSHOT);
  const [progress, setProgress] = useState<CalibrationProgress>(INITIAL_CALIBRATION_PROGRESS);
  const [draft, setDraft] = useState<DigitalTwinProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [wasSaved, setWasSaved] = useState(false);
  const active = camera.stage === "requesting-camera" || camera.stage === "loading-model" || camera.stage === "running";
  const visible = camera.stage === "loading-model" || camera.stage === "running";

  useEffect(() => {
    const stop = () => tracker.current?.stop("pagehide");
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      tracker.current?.dispose("component-unmount");
      tracker.current = null;
    };
  }, []);

  function start(force = false) {
    if (!video.current || !canvas.current || (active && !force) || saving || (!!draft && !force)) return;
    calibrator.current = new ProportionCalibrator(patientId);
    completionReported.current = false;
    lastSampleTrace.current = { accepted: 0, lastRejectedAt: -Infinity };
    lastReasonUpdateAt.current = -Infinity;
    setWasSaved(false);
    setDraft(null);
    setMessage("");
    const initial: CalibrationProgress = { status: "collecting", accepted: 0, required: CALIBRATION_MIN_FRAMES, message: "Stand facing the camera with both shoulders, hips, elbows and wrists visible. Keep your arms relaxed at your sides." };
    progressRef.current = initial;
    setProgress(initial);
    tracker.current ??= createBrowserTracker(video.current, {
      onSnapshot(snapshot) {
        if (previousStage.current !== snapshot.stage) {
          calibrationDiagnostic("tracker-stage", { from: previousStage.current, to: snapshot.stage });
          previousStage.current = snapshot.stage;
        }
        setCamera(snapshot);
      },
      onFrame(frame, width, height) {
        if (canvas.current) renderSkeleton(canvas.current, frame, width, height);
        if (!frame || completionReported.current) return;
        const next = calibrator.current?.add(frame, width, height);
        if (next) {
          const previous = progressRef.current;
          const nextCount = next.status === "ready" ? null : next.accepted;
          const previousCount = previous.status === "ready" ? null : previous.accepted;
          const detailsChanged = next.status === "rejected" && previous.status === "rejected"
            && JSON.stringify(next.lowConfidenceJoints) !== JSON.stringify(previous.lowConfidenceJoints);
          const reasonUpdateDue = detailsChanged && performance.now() - lastReasonUpdateAt.current >= 500;
          if (next.status !== previous.status || nextCount !== previousCount || next.message !== previous.message || reasonUpdateDue) {
            progressRef.current = next;
            setProgress(next);
            if (next.status === "rejected") lastReasonUpdateAt.current = performance.now();
          }
          if (next.status === "rejected") {
            const now = performance.now();
            if (now - lastSampleTrace.current.lastRejectedAt >= 1000) {
              calibrationDiagnostic("sample-rejected", { accepted: next.accepted, required: next.required, reason: next.message,
                lowConfidenceJoints: next.lowConfidenceJoints?.map((joint) => `${joint.name}: visibility ${Math.round(joint.visibility * 100)}%, presence ${joint.presence === null ? "n/a" : `${Math.round(joint.presence * 100)}%`}, effective ${Math.round(joint.confidence * 100)}%`).join("; ") ?? null });
              lastSampleTrace.current.lastRejectedAt = now;
            }
          } else if (next.status === "collecting" && next.accepted > lastSampleTrace.current.accepted) {
            lastSampleTrace.current.accepted = next.accepted;
            calibrationDiagnostic("sample-accepted", { accepted: next.accepted, required: next.required });
          }
        }
        const completed = calibrator.current?.result();
        if (completed?.ok && !completionReported.current) {
          completionReported.current = true;
          calibrationDiagnostic("draft-ready", { accepted: completed.profile.proportions.sampleCount });
          setDraft(completed.profile);
          const ready: CalibrationProgress = { status: "collecting", accepted: completed.profile.proportions.sampleCount, required: CALIBRATION_MIN_FRAMES, message: "Stable pose recorded. Review the live framing, then save this profile." };
          progressRef.current = ready;
          setProgress(ready);
        } else if (completed && !completed.ok && next?.status === "collecting" && next.message === "Stable pose recorded.") {
          const rejected: CalibrationProgress = { status: "rejected", accepted: next.accepted, required: next.required, message: completed.message };
          progressRef.current = rejected;
          setProgress(rejected);
        }
      },
      onError(problem) {
        calibrationDiagnostic("tracker-error", { code: problem.code, message: problem.message });
        setMessage(problem.message);
        setCamera((current) => ({ ...current, stage: "error", error: problem }));
        try { onError?.(problem); } catch { /* host callback must not interrupt cleanup */ }
      },
    });
    void tracker.current.start();
  }

  function stop() {
    tracker.current?.stop("user-stop");
    setMessage("Calibration paused. Your camera has been turned off.");
  }

  function cancel() {
    tracker.current?.stop("calibration-cancelled");
    calibrator.current = null;
    completionReported.current = false;
    setDraft(null);
    const cancelled: CalibrationProgress = { status: "collecting", accepted: 0, required: CALIBRATION_MIN_FRAMES, message: "Calibration cancelled. Start again whenever you are ready." };
    progressRef.current = cancelled;
    setProgress(cancelled);
    setMessage("Calibration cancelled. Your camera is off; any unsaved sample draft was discarded.");
    setWasSaved(false);
  }

  function retake() {
    calibrationDiagnostic("retake-requested", { cameraStage: camera.stage });
    if (camera.stage !== "running") tracker.current?.stop("calibration-retake");
    setDraft(null);
    setWasSaved(false);
    start(true);
  }

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setMessage("Saving your proportion profile…");
    try {
      await onComplete(draft);
      tracker.current?.stop("calibration-saved");
      setWasSaved(true);
      setMessage("Calibration saved. Your personalised proportion model is ready.");
      setDraft(null);
      const saved: CalibrationProgress = { status: "collecting", accepted: draft.proportions.sampleCount, required: CALIBRATION_MIN_FRAMES, message: "Calibration is saved to your patient profile." };
      progressRef.current = saved;
      setProgress(saved);
    } catch (cause) {
      const problem: MovementIntegrationError = { code: "calibration_failed", message: cause instanceof Error ? cause.message : "Calibration could not be saved. Retry when your connection is available.", recoverable: true };
      setMessage(problem.message);
      try { onError?.(problem); } catch { /* host callback must not interrupt retry */ }
    } finally { setSaving(false); }
  }

  const status = camera.stage === "requesting-camera" ? "Waiting for camera permission"
    : camera.stage === "loading-model" ? "Loading pose model"
      : camera.stage === "error" ? camera.error?.code === "model_load_failed" ? "Pose model unavailable" : "Calibration camera unavailable"
        : draft ? "Ready to save"
          : camera.stage === "running" ? "Collecting stable pose samples"
            : wasSaved ? "Calibration saved" : "Camera off";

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
        {!visible && <div className={styles.placeholder}><strong>{camera.stage === "requesting-camera" ? "Waiting for camera access" : camera.stage === "error" ? camera.error?.code === "model_load_failed" ? "Pose model unavailable" : "Camera unavailable" : wasSaved ? "Calibration saved" : "Camera is off"}</strong><span>{camera.stage === "error" ? camera.error?.message : wasSaved ? "Your saved calibration is ready in the personalized model above." : "Start calibration to check framing and collect pose-only samples."}</span></div>}
      </div>
      <div className={styles.actions}>
        <button type="button" className={`auth-submit ${styles.startButton}`} onClick={() => start()} disabled={active || saving || !!draft}>
          {saving ? "Saving calibration…" : camera.stage === "requesting-camera" ? "Requesting camera…" : camera.stage === "loading-model" ? "Loading pose model…" : camera.stage === "running" ? draft ? "Ready to review" : "Collecting samples" : camera.stage === "error" ? camera.error?.code === "model_load_failed" ? "Retry pose model" : "Retry camera" : wasSaved ? "Calibration saved" : "Start calibration"}
        </button>
        <button type="button" className="text-button" onClick={stop} disabled={!active}>Stop camera</button>
        {!wasSaved && <button type="button" className="text-button" onClick={cancel} disabled={saving}>Cancel calibration</button>}
        {draft && <button type="button" className="auth-submit" onClick={() => void save()} disabled={saving}>{saving ? "Saving…" : "Save calibration"}</button>}
        {draft && <button type="button" className="text-button" onClick={() => retake()} disabled={saving}>Retake</button>}
      </div>
    </div>
    <div className={styles.status} role={message ? "status" : "status"} aria-live="polite" aria-atomic="true">
      <strong>{status}</strong>
      <span>{message || (progress.status === "rejected" ? progress.message : camera.stage === "running" ? camera.tracking.message : progress.message)}</span>
      <span>Tracking quality: {camera.stage === "running" ? `${camera.tracking.status} · ${Math.round(camera.tracking.confidence * 100)}% required-joint confidence` : "Not measuring"}</span>
      {progress.status !== "ready" && <><span>Reliable neutral samples: {Math.min(progress.accepted, progress.required)} of {progress.required}</span>
        {progress.status === "rejected" && progress.lowConfidenceJoints && <span>Required-joint confidence (75% minimum): {progress.lowConfidenceJoints.map((joint) => `${joint.name} ${Math.round(joint.confidence * 100)}%`).join(" · ")}</span>}
        {camera.stage === "running" && <progress value={Math.min(progress.accepted, progress.required)} max={progress.required} aria-label="Reliable calibration samples collected" />}</>}
      {camera.stage === "error" && camera.error && <p role="alert">{camera.error.message}</p>}
    </div>
    <p className={styles.disclaimer}>This proportional model is a simplified visual aid, not an anatomical reconstruction or clinical measurement.</p>
  </section></FullscreenRegion>;
}

function calibrationDiagnostic(event: string, details: Readonly<Record<string, string | number | boolean | null>>): void {
  if (process.env.NODE_ENV === "development") console.debug("[Kinora calibration]", event, details);
}
