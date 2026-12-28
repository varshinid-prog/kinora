"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LiveExerciseSessionProps, MovementIntegrationError, SessionSummary } from "@/types/contracts";
import { AbductionSession, type AssessmentSnapshot, validateAbductionPrescription } from "@/lib/biomechanics/abduction-session";
import { createBrowserTracker } from "@/lib/pose/browser-tracker";
import { INITIAL_SNAPSHOT, type LiveTracker } from "@/lib/pose/live-tracker";
import { renderSkeleton } from "@/lib/pose/skeleton";
import { makeTargetPose, retargetReferenceFrame, selectReferenceTarget, type ReferenceTarget } from "@/lib/twin/retarget";
import { validateReferenceMotion } from "@/lib/motion/reference";
import cameraStyles from "@/components/pose/live-pose-tracker.module.css";
import styles from "./session.module.css";
import { FullscreenRegion } from "@/components/ui/fullscreen-region";

const degrees = (value: number | undefined) => value === undefined ? "—" : `${Math.round(value)}°`;
const phaseLabel = { rest: "Rest", raising: "Raising", target: "Target", lowering: "Lowering" } as const;

export function LiveExerciseSession({ prescription, referenceMotion, twinProfile, onFeedback, onError, onSessionComplete, onActivityChange, startLabel = "Start session", manageFullscreen = true, comparisonLayout = false, showPhaseTarget = true }: LiveExerciseSessionProps & { onActivityChange?: (active: boolean) => void; startLabel?: string; manageFullscreen?: boolean; comparisonLayout?: boolean; showPhaseTarget?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tracker = useRef<LiveTracker | null>(null);
  const session = useRef<AbductionSession | null>(null);
  const startedPerf = useRef(0);
  const paused = useRef(false);
  const finished = useRef(false);
  const lastPublish = useRef(-Infinity);
  const previous = useRef<AssessmentSnapshot | null>(null);
  const renderWindow = useRef<{ startedAt: number; commits: number } | null>(null);
  const callbacks = useRef({ onFeedback, onError, onSessionComplete });
  const [camera, setCamera] = useState(INITIAL_SNAPSHOT);
  const [assessment, setAssessment] = useState<AssessmentSnapshot | null>(null);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState<MovementIntegrationError | null>(null);
  const referenceTargets = useMemo<ReferenceTarget[]>(() => {
    if (!twinProfile || twinProfile.patientId !== prescription.patientId || !referenceMotion) return [];
    const validated = validateReferenceMotion(referenceMotion);
    if (!validated.ok || validated.motion.exerciseType !== prescription.exerciseType || validated.motion.affectedSide !== prescription.affectedSide) return [];
    return validated.motion.frames.flatMap((frame) => {
      const pose = retargetReferenceFrame(frame, twinProfile, prescription.affectedSide, prescription.constraints);
      return pose ? [{ frame, pose }] : [];
    });
  }, [twinProfile, prescription, referenceMotion]);
  const invalid = validateAbductionPrescription(prescription);
  const c = prescription.constraints;
  const goal = c.repetitions * c.sets;
  const effectiveMax = Math.min(c.prescribedMaxDegrees, c.rules.find((rule) => rule.key === "movement_limit" && rule.enabled)?.thresholdDegrees ?? c.prescribedMaxDegrees);
  const active = camera.stage === "running" || camera.stage === "loading-model" || camera.stage === "requesting-camera";
  const cameraVisible = camera.stage === "running" || camera.stage === "loading-model";
  const completed = assessment?.completed ?? 0;
  const metrics = assessment?.metrics;
  const ready = camera.stage === "running" && metrics?.tracking.status === "ready" && !summary;
  const setNumber = Math.min(c.sets, Math.floor(completed / c.repetitions) + 1);
  const setProgress = completed === goal ? c.repetitions : completed % c.repetitions;

  useEffect(() => { callbacks.current = { onFeedback, onError, onSessionComplete }; }, [onFeedback, onError, onSessionComplete]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const now = performance.now();
    const window = renderWindow.current;
    if (!window) { renderWindow.current = { startedAt: now, commits: 1 }; return; }
    window.commits += 1;
    const elapsed = now - window.startedAt;
    if (elapsed >= 5000) {
      console.debug("[Kinora session] React commit window", { commitsPerSecond: Math.round(window.commits * 1000 / elapsed * 10) / 10 });
      renderWindow.current = { startedAt: now, commits: 0 };
    }
  });
  useEffect(() => {
    if (invalid) {
      try { callbacks.current.onError?.({ code: "session_failed", message: invalid, recoverable: false }); }
      catch { /* host callback must not interrupt the view */ }
    }
  }, [invalid]);
  useEffect(() => {
    const handlePageHide = () => {
      paused.current = true;
      const engine = session.current;
      if (engine && !finished.current) {
        const next = engine.pause(Math.max(0, performance.now() - startedPerf.current));
        previous.current = next;
        setAssessment(next);
      }
      tracker.current?.stop("pagehide");
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      tracker.current?.dispose("component-unmount");
      tracker.current = null;
    };
  }, []);

  const elapsed = () => Math.max(0, performance.now() - startedPerf.current);

  function publish(next: AssessmentSnapshot, force = false) {
    const prev = previous.current;
    const now = performance.now();
    if (force || !prev || next.metrics.phase !== prev.metrics.phase ||
        next.metrics.tracking.status !== prev.metrics.tracking.status ||
        next.completed !== prev.completed || next.feedback.message !== prev.feedback.message || now - lastPublish.current >= 180) {
      setAssessment(next);
      previous.current = next;
      lastPublish.current = now;
    }
  }

  function reportError(problem: MovementIntegrationError) {
    setError(problem);
    try { callbacks.current.onError?.(problem); } catch { /* host callback must not interrupt cleanup */ }
  }

  function end(stoppedByPatient: boolean, discomfort = false) {
    const engine = session.current;
    if (!engine || finished.current) return;
    finished.current = true;
    paused.current = true;
    tracker.current?.stop(stoppedByPatient ? "session-ended-by-patient" : "session-completed");
    const result = engine.finish(new Date().toISOString(), elapsed(), stoppedByPatient, discomfort);
    publish(engine.current, true);
    setSummary(result);
    setError(null);
    const deliveryFailed = () => reportError({ code: "session_failed", message: "The host application could not accept the session summary. The observations remain visible for review.", recoverable: true });
    try {
      void Promise.resolve(callbacks.current.onSessionComplete(result)).then(
        () => onActivityChange?.(false),
        () => { deliveryFailed(); onActivityChange?.(false); },
      );
    } catch { deliveryFailed(); onActivityChange?.(false); }
  }

  function start() {
    if (finished.current || !video.current || !canvas.current || active) return;
    if (invalid) {
      reportError({ code: "session_failed", message: invalid, recoverable: false });
      return;
    }
    if (!session.current) {
      try {
        startedPerf.current = performance.now();
        session.current = new AbductionSession(prescription, crypto.randomUUID(), new Date().toISOString(),
          (event) => callbacks.current.onFeedback?.(event));
        setStarted(true);
        onActivityChange?.(true);
        publish(session.current.current, true);
      } catch {
        reportError({ code: "session_failed", message: "The movement session could not be initialized.", recoverable: false });
        return;
      }
    }
    tracker.current ??= createBrowserTracker(video.current, {
      onSnapshot: setCamera,
      onFrame(frame, width, height) {
        const engine = session.current;
        if (!engine || paused.current || finished.current) {
          if (canvas.current) renderSkeleton(canvas.current, frame, width, height);
          return;
        }
        const next = frame
          ? engine.ingest({ ...frame, timestampMs: elapsed() }, width, height)
          : engine.pause(elapsed(), "Assessment paused. Camera tracking was interrupted.", false);
        if (canvas.current) {
          let target;
          if (showPhaseTarget && frame && twinProfile?.patientId === prescription.patientId && next.metrics.tracking.status === "ready") {
            const liveAngle = next.metrics.primaryAngleDegrees ?? 0;
            target = referenceTargets.length
              ? selectReferenceTarget(referenceTargets, next.metrics.phase, liveAngle)?.pose
              : makeTargetPose(twinProfile, prescription.affectedSide,
                (prescription.constraints.targetMinDegrees + prescription.constraints.targetMaxDegrees) / 2,
                prescription.constraints, elapsed());
          }
          renderSkeleton(canvas.current, frame, width, height, target);
        }
        publish(next, !frame);
        if (next.dosageComplete) end(false);
      },
      onError(problem) {
        paused.current = true;
        const engine = session.current;
        if (engine) publish(engine.pause(elapsed(), problem.message), true);
        reportError(problem);
      },
    });
    paused.current = false;
    setError(null);
    void tracker.current.start();
  }

  function pause() {
    if (!session.current || finished.current) return;
    paused.current = true;
    publish(session.current.pause(elapsed()), true);
    tracker.current?.stop("session-paused");
  }

  const status = summary ? "Session ended" : error ? error.code === "model_load_failed" ? "Pose model unavailable" : "Camera / assessment unavailable"
    : invalid ? "Prescription unavailable" : camera.stage === "requesting-camera" ? "Waiting for camera permission"
      : camera.stage === "loading-model" ? "Loading pose model"
        : camera.stage === "running" ? ready ? "Assessment ready" : "Assessment paused"
          : started ? "Session paused" : "Ready to start";
  const guidance = summary ? (summary.reportedDiscomfort ? "Session stopped. Contact your physiotherapist about the discomfort before continuing." : "Session results are ready for review.")
    : invalid ?? error?.message ?? (camera.stage === "requesting-camera" ? "Approve camera access to continue."
      : camera.stage === "loading-model" ? "Downloading the pose model. You can pause or stop at any time."
        : assessment?.feedback.message ?? "Face the camera with your shoulders, hips and assessed arm visible.");

  const content = <section aria-label="Shoulder abduction session" className={comparisonLayout ? styles.comparisonSession : undefined}>
      <div className={styles.plan}>
        <div><h2>Shoulder abduction</h2><p>{prescription.affectedSide === "bilateral" ? "Both anatomical arms together" : `Anatomical ${prescription.affectedSide} arm`} · Front view</p></div>
        <div><strong>{c.targetMinDegrees}–{c.targetMaxDegrees}°</strong><span>Prescribed target · max {effectiveMax}°</span></div>
        <div><strong>{c.sets} × {c.repetitions}</strong><span>Sets × repetitions · {c.holdDurationMs / 1000}s hold</span></div>
      </div>
      <div className={styles.primaryGuidance} data-critical={error || invalid || camera.stage === "running" && metrics?.tracking.status !== "ready" ? "true" : undefined} role="status" aria-live="polite" aria-atomic="true">
        <span>{status}</span>
        <strong>{guidance}</strong>
      </div>
      <div className={cameraStyles.tracker}>
        <div className={cameraStyles.cameraColumn}>
          <div className={cameraStyles.cameraHeading}><h2>Camera preview</h2><span className={cameraStyles.mirrorLabel}>Mirrored</span></div>
          <div className={cameraStyles.controls}>
            <button type="button" className={cameraStyles.primary} onClick={start} disabled={active || !!summary || !!invalid}>{summary ? "Session ended" : active ? "Session active" : error?.code === "model_load_failed" ? "Retry pose model" : error ? "Retry camera" : started ? "Resume session" : startLabel}</button>
            <button type="button" className={cameraStyles.secondary} onClick={pause} disabled={!active || !!summary}>Pause</button>
            <button type="button" className={cameraStyles.secondary} onClick={() => end(true)} disabled={!started || !!summary}>End session</button>
            <button type="button" className={styles.discomfort} onClick={() => end(true, true)} disabled={!started || !!summary}>Report discomfort</button>
          </div>
          <div className={`${cameraStyles.surface} ${comparisonLayout ? "kinora-comparison-stage" : ""}`}>
            <video ref={video} className={cameraStyles.video} autoPlay playsInline muted aria-label="Mirrored live camera preview" />
            <canvas ref={canvas} className={cameraStyles.overlay} aria-hidden="true" />
            {!cameraVisible && <div className={cameraStyles.placeholder}><strong>{summary ? "Session ended" : camera.stage === "requesting-camera" ? "Waiting for camera access" : "Camera off"}</strong><span>{started ? "Camera frames are not being captured." : "Start the session to enable the camera."}</span></div>}
          </div>
          {twinProfile?.patientId === prescription.patientId
          ? showPhaseTarget ? <p className={cameraStyles.privacy}>Solid outline: tracked pose. Dotted outline: {referenceTargets.length ? "reference retargeted for this movement phase" : "prescribed target pose"}. The target is limited by your clinician&apos;s plan and pauses when tracking is unclear.</p>
            : <p className={cameraStyles.privacy}>Solid outline: tracked pose. Select Combined overlay to add the calibrated phase target when tracking is clear.</p>
            : <p className={cameraStyles.privacy}>Personalised target overlay is unavailable until a valid calibration is saved. The live movement assessment remains available.</p>}
          <p className={cameraStyles.privacy}>Camera frames stay on this device. No video is uploaded or recorded.</p>
        </div>
        <div className={cameraStyles.readings}>
          <div className={`${cameraStyles.status} ${comparisonLayout ? styles.comparisonDuplicateStatus : ""}`} data-ready={ready} role="status" aria-live="polite" aria-atomic="true">
            <p className={cameraStyles.statusTitle}><span className={cameraStyles.dot} aria-hidden="true" />{status}</p>
            <p className={cameraStyles.description}>{guidance}</p>
          </div>
          <div className={styles.repPanel}>
            <div><span className={styles.label}>Repetitions</span><strong>{completed}<span className={styles.total}> / {goal}</span></strong></div>
            <div><span className={styles.label}>Target met</span><strong>{assessment?.targetMet ?? 0}</strong></div>
            <progress className={styles.progress} value={completed} max={Math.max(1, goal)} aria-label="Completed prescribed repetitions" />
            <p className={cameraStyles.description}>Set {setNumber} of {c.sets} · {setProgress}/{c.repetitions} reps · {summary ? "Ended" : ready && metrics ? phaseLabel[metrics.phase] : "Paused"}</p>
          </div>
          <div className={cameraStyles.measurement}>
            <h2>Projected shoulder elevation</h2>
            <dl className={cameraStyles.angleGrid}>
              {prescription.affectedSide !== "right" && <div><dt>Anatomical left</dt><dd>{degrees(ready ? assessment?.sideAngles.left : undefined)}</dd></div>}
              {prescription.affectedSide !== "left" && <div><dt>Anatomical right</dt><dd>{degrees(ready ? assessment?.sideAngles.right : undefined)}</dd></div>}
            </dl>
            <p className={cameraStyles.description}>Tracking confidence: {camera.stage === "running" && metrics ? `${Math.round(metrics.tracking.confidence * 100)}%` : "waiting for camera"}</p>
            <details className={styles.secondaryDetails}>
              <summary>Movement details</summary>
            <dl className={cameraStyles.diagnostics}>
              <div><dt>Torso deviation</dt><dd>{degrees(ready ? metrics?.torsoDeviationDegrees : undefined)}</dd></div>
              <div><dt>Elbow flexion</dt><dd>{degrees(ready ? metrics?.elbowFlexionDegrees : undefined)}</dd></div>
              <div><dt>Target hold</dt><dd>{ready ? `${((assessment?.holdMs ?? 0) / 1000).toFixed(1)}s` : "—"} / {c.holdDurationMs / 1000}s</dd></div>
            </dl>
            </details>
          </div>
          <p className={`${cameraStyles.description} ${comparisonLayout ? styles.comparisonDisclaimer : ""}`}>Estimates depend on the camera view and are not clinically validated. Confidence is the weakest required landmark, not clinical accuracy. Insufficient tracking discards an incomplete repetition. Stop if you experience discomfort and contact your physiotherapist.</p>
        </div>
      </div>
      {summary && <section className={styles.summary} aria-label="Session summary">
        <h2>Session summary</h2>
        <dl className={styles.summaryGrid}>
          <div><dt>Completed repetitions</dt><dd>{summary.completedRepetitions}</dd></div>
          <div><dt>Target criteria met</dt><dd>{summary.targetMetRepetitions}</dd></div>
          <div><dt>Observed compensation / limit flags</dt><dd>{summary.repetitions.filter((r) => r.compensations.length > 0 || !r.withinPrescribedLimits).length}</dd></div>
          <div><dt>Frames ready for assessment</dt><dd>{Math.round(summary.trackingQuality * 100)}%</dd></div>
        </dl>
        {error && <p role="alert">{error.message}</p>}
        {summary.reportedDiscomfort && <p role="status">Discomfort reported. Contact your physiotherapist before continuing.</p>}
        <p className={cameraStyles.description}>These observations are not a diagnosis or safety assessment. Results are provided to the host application through the session callback.</p>
      </section>}
    </section>;
  return manageFullscreen ? <FullscreenRegion label="live shoulder abduction session" className={styles.fullscreen}>{content}</FullscreenRegion> : content;
}
