"use client";

import { useEffect, useRef, useState } from "react";
import type { MotionRecorderProps, MovementIntegrationError, ReferenceMotion } from "@/types/contracts";
import { createBrowserTracker } from "@/lib/pose/browser-tracker";
import { INITIAL_SNAPSHOT, type LiveTracker } from "@/lib/pose/live-tracker";
import { renderSkeleton } from "@/lib/pose/skeleton";
import { ReferenceRecorder, type CaptureSnapshot } from "@/lib/motion/recorder";
import { supportedReferenceSide } from "@/lib/motion/reference";
import { ReferenceMotionPlayer } from "./reference-motion-player";
import { FullscreenRegion } from "@/components/ui/fullscreen-region";
import cameraStyles from "@/components/pose/live-pose-tracker.module.css";
import styles from "./reference.module.css";

export function MotionRecorder(props: MotionRecorderProps) {
  // Changing the host's exercise or anatomical side must cancel any active
  // capture and prevent a recording from being attributed to the new selection.
  return <FullscreenRegion label="therapist reference capture"><RecorderInstance key={`${props.exerciseType}:${props.affectedSide}`} {...props} /></FullscreenRegion>;
}

function RecorderInstance({ exerciseType, affectedSide, onRecordingComplete, onError }: MotionRecorderProps) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tracker = useRef<LiveTracker | null>(null);
  const recorder = useRef<ReferenceRecorder | null>(null);
  const lastPublish = useRef(-Infinity);
  const previousStage = useRef("");
  const previousMessage = useRef("");
  const callbacks = useRef({ onRecordingComplete, onError });
  const deliveryPending = useRef(false);
  const delivered = useRef(false);
  const [camera, setCamera] = useState(INITIAL_SNAPSHOT);
  const [capture, setCapture] = useState<CaptureSnapshot | null>(null);
  const [draft, setDraft] = useState<ReferenceMotion | null>(null);
  const [error, setError] = useState<MovementIntegrationError | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const supported = exerciseType === "shoulder_abduction" && supportedReferenceSide(affectedSide);
  const active = ["requesting-camera", "loading-model", "running"].includes(camera.stage);

  useEffect(() => { callbacks.current = { onRecordingComplete, onError }; }, [onRecordingComplete, onError]);
  useEffect(() => {
    if (!supported) {
      try { callbacks.current.onError?.({ code: "invalid_motion", message: "Only front-view shoulder abduction reference capture is supported.", recoverable: false }); }
      catch { /* host error handler must not prevent rendering */ }
    }
  }, [supported]);
  useEffect(() => {
    const hide = () => { recorder.current = null; setCapture(null); tracker.current?.stop("pagehide"); };
    window.addEventListener("pagehide", hide);
    return () => { window.removeEventListener("pagehide", hide); tracker.current?.dispose("component-unmount"); tracker.current = null; recorder.current = null; };
  }, []);

  function report(problem: MovementIntegrationError) {
    setError(problem);
    try { callbacks.current.onError?.(problem); } catch { /* preserve local draft and cleanup */ }
  }

  function startCamera() {
    if (!supported || active || draft || !video.current || !canvas.current) return;
    setError(null);
    tracker.current ??= createBrowserTracker(video.current, {
      onSnapshot: setCamera,
      onFrame(frame, width, height) {
        if (canvas.current) renderSkeleton(canvas.current, frame, width, height);
        if (!recorder.current) return;
        const current = frame ? recorder.current.push(frame, width, height) : recorder.current.interrupt();
        const now = performance.now();
        if (current.stage !== previousStage.current || current.message !== previousMessage.current || now - lastPublish.current >= 150) {
          lastPublish.current = now;
          previousStage.current = current.stage;
          previousMessage.current = current.message;
          setCapture(current);
        }
        if (current.motion) {
          recorder.current = null;
          setDraft(current.motion);
          // The camera video will unmount while reviewing. Release the old tracker
          // before allowing another attempt on a new video element.
          tracker.current?.stop("reference-capture-complete");
          tracker.current?.dispose("reference-capture-complete");
          tracker.current = null;
        }
      },
      onError(problem) {
        recorder.current = null;
        setCapture(null);
        report(problem);
      },
    });
    void tracker.current.start();
  }

  function startCapture() {
    if (camera.stage !== "running" || recorder.current || !supported) return;
    try {
      recorder.current = new ReferenceRecorder(affectedSide, crypto.randomUUID(), new Date().toISOString());
      previousStage.current = previousMessage.current = "";
      setCapture(recorder.current.current);
      setError(null);
    } catch {
      report({ code: "invalid_motion", message: "Could not initialize reference recording. Retry on localhost or HTTPS.", recoverable: true });
    }
  }

  function cancelCapture() { recorder.current = null; setCapture(null); }
  function stopCamera() { cancelCapture(); tracker.current?.stop("reference-camera-stopped"); }
  function resetDraft() {
    if (deliveryPending.current) return;
    setDraft(null); setCapture(null); setAccepted(false); setError(null);
    delivered.current = false;
  }
  async function accept() {
    if (!draft || deliveryPending.current || delivered.current) return;
    deliveryPending.current = true;
    setAccepting(true); setError(null);
    try {
      await callbacks.current.onRecordingComplete(draft);
      delivered.current = true;
      setAccepted(true);
    } catch {
      report({ code: "invalid_motion", message: "The host could not accept the reference. Your local recording is still available; retry acceptance or record again.", recoverable: true });
    } finally {
      deliveryPending.current = false;
      setAccepting(false);
    }
  }

  if (!supported) return <p role="alert">Only shoulder abduction is supported for reference capture.</p>;
  if (draft) return <section aria-label="Review reference recording">
    <div className={styles.review}><h2>Review captured reference</h2><p className={cameraStyles.description}>Review the full movement and anatomical side. Acceptance sends the pose-only recording to the host; it does not approve or prescribe an exercise.</p></div>
    <ReferenceMotionPlayer motion={draft} />
    <div className={cameraStyles.controls}>
      <button type="button" className={cameraStyles.primary} disabled={accepting || accepted} onClick={() => void accept()}>{accepted ? "Reference accepted" : accepting ? "Accepting…" : "Accept reference"}</button>
      <button type="button" className={cameraStyles.secondary} disabled={accepting} onClick={resetDraft}>Record again</button>
    </div>
    {accepted && <p role="status">Reference delivered to the host application.</p>}
    {error && <p role="alert">{error.message}</p>}
  </section>;

  const status = error ? error.code === "model_load_failed" ? "Pose model unavailable" : "Camera unavailable" : camera.stage === "requesting-camera" ? "Waiting for permission"
    : camera.stage === "loading-model" ? "Loading pose model" : capture?.stage === "armed" ? "Ready to capture"
    : capture?.stage === "capturing" ? "Capturing reference" : capture ? "Waiting for starting position"
    : camera.stage === "running" ? "Camera ready" : "Camera off";
  const message = error?.message ?? capture?.message ?? (camera.stage === "running"
    ? "Face the camera with both shoulders, hips and the demonstrated arm through the wrist visible. Start capture when ready."
    : camera.stage === "loading-model" ? "Downloading and initializing the pose model." : "Start the camera to preview your positioning.");

  return <section aria-label="Record shoulder abduction reference">
    <div className={styles.review}><h2>Record one demonstration</h2><p className={cameraStyles.description}>{affectedSide === "bilateral" ? "Both anatomical arms together" : `Anatomical ${affectedSide} arm`} · Front view</p></div>
    <div className={cameraStyles.tracker}>
      <div className={cameraStyles.cameraColumn}>
        <div className={cameraStyles.cameraHeading}><h2>Camera preview</h2><span className={cameraStyles.mirrorLabel}>Mirrored</span></div>
        <div className={cameraStyles.controls}>
          <button type="button" className={cameraStyles.primary} disabled={active} onClick={startCamera}>{active ? "Camera active" : error?.code === "model_load_failed" ? "Retry pose model" : error ? "Retry camera" : "Start camera"}</button>
          <button type="button" className={cameraStyles.secondary} disabled={camera.stage !== "running" || !!capture} onClick={startCapture}>Capture repetition</button>
          {capture && <button type="button" className={cameraStyles.secondary} onClick={cancelCapture}>Cancel capture</button>}
          <button type="button" className={cameraStyles.secondary} disabled={!active} onClick={stopCamera}>Stop camera</button>
        </div>
        <div className={cameraStyles.surface}>
          <video ref={video} className={cameraStyles.video} autoPlay muted playsInline aria-label="Mirrored live camera preview" />
          <canvas ref={canvas} className={cameraStyles.overlay} aria-hidden="true" />
          {camera.stage !== "running" && camera.stage !== "loading-model" && <div className={cameraStyles.placeholder}>Camera off</div>}
        </div>
        <p className={cameraStyles.privacy}>No video or images are recorded. Only qualified skeletal points are held in memory.</p>
      </div>
      <div className={cameraStyles.readings}>
        <div className={cameraStyles.status} role="status" aria-live="polite" data-ready={capture?.stage === "armed" || capture?.stage === "capturing"}>
          <p className={cameraStyles.statusTitle}><span className={cameraStyles.dot} aria-hidden="true" />{status}</p>
          <p className={cameraStyles.description}>{message}</p>
        </div>
        <dl className={cameraStyles.diagnostics}>
          <div><dt>Captured poses</dt><dd>{capture?.samples ?? 0}</dd></div>
          <div><dt>Capture duration</dt><dd>{((capture?.durationMs ?? 0) / 1000).toFixed(1)}s</dd></div>
          <div><dt>Capture confidence</dt><dd>{capture?.confidence == null ? "—" : `${Math.round(capture.confidence * 100)}%`}</dd></div>
          <div><dt>Inference rate</dt><dd>{camera.inferenceFps == null ? "—" : `${camera.inferenceFps.toFixed(1)} FPS`}</dd></div>
        </dl>
        <p className={cameraStyles.description}>Capture starts at a stationary starting position and completes after one observed return. Tracking loss discards the incomplete attempt. Stop at any time. This prototype requires clinician review.</p>
      </div>
    </div>
  </section>;
}
