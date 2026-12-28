import type { MovementIntegrationError, PoseFrame, TrackingAssessment } from "@/types/contracts";
import { assessShoulderTracking, REQUIRED_LANDMARKS, shoulderElevation } from "@/lib/biomechanics/shoulder";
import type { PoseEstimator } from "./estimator";
import { PoseSmoother } from "./smoothing";

export type TrackerStage = "idle" | "requesting-camera" | "loading-model" | "running" | "error";
export interface TrackerSnapshot {
  stage: TrackerStage;
  tracking: TrackingAssessment;
  leftDegrees: number | null;
  rightDegrees: number | null;
  inferenceFps: number | null;
  error?: MovementIntegrationError;
}

export const INITIAL_SNAPSHOT: TrackerSnapshot = {
  stage: "idle",
  tracking: { status: "lost", confidence: 0, missingLandmarks: [...REQUIRED_LANDMARKS] },
  leftDegrees: null, rightDegrees: null, inferenceFps: null,
};

export interface TrackerDependencies {
  getCamera(): Promise<MediaStream>;
  loadEstimator(): Promise<PoseEstimator>;
  requestFrame(callback: FrameRequestCallback): number;
  cancelFrame(id: number): void;
  now(): number;
  diagnostic?(event: string, details: Readonly<Record<string, string | number | boolean | null>>): void;
}

export interface TrackerCallbacks {
  onSnapshot(snapshot: TrackerSnapshot): void;
  onFrame(frame: PoseFrame | null, width: number, height: number): void;
  onError?(error: MovementIntegrationError): void;
}

interface ActiveRun {
  stream?: MediaStream;
  estimator?: PoseEstimator;
  animationId?: number;
  removeListeners?: () => void;
}

type DiagnosticDetails = Readonly<Record<string, string | number | boolean | null>>;

function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

function cameraError(cause: unknown): MovementIntegrationError {
  const name = cause instanceof Error || cause instanceof DOMException ? cause.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return { code: "camera_permission_denied", message: "Camera access was denied. Allow camera access in your browser settings, then retry.", recoverable: true };
  }
  return { code: "camera_unavailable", message: "Camera unavailable. Check that a camera is connected, not in use by another app, and that you are on localhost or HTTPS.", recoverable: true };
}

/** Owns one stream, one model, one frame loop. Async results from cancelled runs are discarded. */
export class LiveTracker {
  private active: ActiveRun | undefined;
  private disposed = false;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly deps: TrackerDependencies,
    private readonly callbacks: TrackerCallbacks,
  ) {}

  async start(): Promise<void> {
    if (this.active || this.disposed) return;
    this.trace("startup-requested", { readyState: this.video.readyState });
    const run: ActiveRun = {};
    this.active = run;
    this.callbacks.onSnapshot({ ...INITIAL_SNAPSHOT, stage: "requesting-camera" });
    let stage: TrackerStage = "requesting-camera";
    try {
      this.trace("camera-requested", {});
      const stream = await this.deps.getCamera();
      if (this.active !== run) { this.trace("late-camera-stream-released", {}); stopStream(stream); return; }
      run.stream = stream;
      const tracks = stream.getVideoTracks();
      this.trace("camera-stream-acquired", { videoTracks: tracks.length, liveTracks: tracks.filter((track) => track.readyState === "live").length });
      if (tracks.length === 0 || !tracks.some((track) => track.readyState === "live")) {
        throw new Error("No active video track");
      }
      const handleDisconnect = () => this.fail(run, {
        code: "camera_unavailable", message: "The camera disconnected. Reconnect it and retry.", recoverable: true,
      });
      const handleMetadata = () => this.trace("video-metadata-loaded", { readyState: this.video.readyState, width: this.video.videoWidth, height: this.video.videoHeight });
      const handleLoadedData = () => this.trace("video-loaded-data", { readyState: this.video.readyState, width: this.video.videoWidth, height: this.video.videoHeight });
      for (const track of tracks) track.addEventListener("ended", handleDisconnect);
      this.video.addEventListener("error", handleDisconnect);
      this.video.addEventListener("loadedmetadata", handleMetadata);
      this.video.addEventListener("loadeddata", handleLoadedData);
      run.removeListeners = () => {
        for (const track of tracks) track.removeEventListener("ended", handleDisconnect);
        this.video.removeEventListener("error", handleDisconnect);
        this.video.removeEventListener("loadedmetadata", handleMetadata);
        this.video.removeEventListener("loadeddata", handleLoadedData);
      };
      this.video.srcObject = stream;
      this.trace("video-stream-attached", { readyState: this.video.readyState, width: this.video.videoWidth, height: this.video.videoHeight });
      await this.video.play();
      this.trace("video-play-resolved", { readyState: this.video.readyState, width: this.video.videoWidth, height: this.video.videoHeight });
      if (this.active !== run) { this.trace("startup-cancelled-during-video-play", {}); return; }

      stage = "loading-model";
      this.callbacks.onSnapshot({ ...INITIAL_SNAPSHOT, stage });
      this.trace("model-initialization-started", {});
      const estimator = await this.deps.loadEstimator();
      if (this.active !== run) { this.trace("late-model-instance-closed", {}); estimator.close(); return; }
      run.estimator = estimator;
      this.trace("model-initialization-complete", {});
      this.callbacks.onSnapshot({ ...INITIAL_SNAPSHOT, stage: "running" });
      this.startLoop(run, estimator);
    } catch (cause) {
      if (this.active !== run) return;
      this.fail(run, stage === "loading-model" ? {
        code: "model_load_failed",
        message: "The pose model could not load. Check your internet connection and browser support, then retry.",
        recoverable: true,
      } : cameraError(cause));
    }
  }

  stop(reason = "user-stop"): void {
    this.release(reason);
    if (!this.disposed) {
      this.callbacks.onFrame(null, 0, 0);
      this.callbacks.onSnapshot(INITIAL_SNAPSHOT);
    }
  }

  dispose(reason = "component-unmount"): void {
    this.disposed = true;
    this.release(reason);
  }

  private release(reason: string): void {
    const run = this.active;
    this.active = undefined; // Invalidate asynchronous permission/model promises before cleanup.
    if (!run) return;
    const tracks = run.stream?.getTracks() ?? [];
    this.trace("cleanup", { reason, streamAttached: this.video.srcObject === run.stream, tracks: tracks.length,
      liveTracks: tracks.filter((track) => track.readyState === "live").length, hasEstimator: !!run.estimator, hasAnimation: run.animationId !== undefined });
    if (run.animationId !== undefined) this.deps.cancelFrame(run.animationId);
    run.removeListeners?.();
    if (run.stream) stopStream(run.stream);
    if (this.video.srcObject === run.stream) {
      this.video.pause();
      this.video.srcObject = null;
    }
    // Stream cleanup must already have happened even if a vendor close throws.
    try { run.estimator?.close(); } catch { /* nothing further can be released here */ }
  }

  private fail(run: ActiveRun, error: MovementIntegrationError): void {
    if (this.active !== run) return;
    this.trace("failure", { code: error.code });
    this.release(`failure:${error.code}`);
    this.callbacks.onFrame(null, 0, 0);
    this.callbacks.onSnapshot({ ...INITIAL_SNAPSHOT, stage: "error", error });
    this.callbacks.onError?.(error);
  }

  private startLoop(run: ActiveRun, estimator: PoseEstimator): void {
    const startedAt = this.deps.now();
    const smoother = new PoseSmoother();
    let lastInferenceAt = -Infinity;
    let lastVideoTime = -1;
    let lastFrameAt = startedAt;
    let lastPublished = -Infinity;
    let previousStatus: TrackingAssessment["status"] = "lost";
    let frameTimes: number[] = [];
    let stalled = false;
    let loggedFirstVideoFrame = false;
    let loggedFirstPose = false;
    let performanceWindowStartedAt = startedAt;
    let measuredFrames = 0;
    let inferenceDurationMs = 0;
    let callbackDurationMs = 0;
    let snapshotPublishes = 0;

    const publish = (snapshot: TrackerSnapshot, now: number) => {
      if (snapshot.tracking.status !== previousStatus || now - lastPublished >= 200) {
        this.callbacks.onSnapshot(snapshot);
        lastPublished = now;
        previousStatus = snapshot.tracking.status;
        snapshotPublishes += 1;
      }
    };

    const tick = () => {
      if (this.active !== run) return;
      const now = this.deps.now();
      const { videoWidth: width, videoHeight: height, currentTime, readyState } = this.video;
      try {
        if (readyState >= 2 && width > 0 && height > 0 && currentTime !== lastVideoTime && now - lastInferenceAt >= 40) {
          if (!loggedFirstVideoFrame) {
            loggedFirstVideoFrame = true;
            this.trace("first-video-frame", { readyState, width, height });
          }
          lastVideoTime = currentTime;
          lastInferenceAt = now;
          lastFrameAt = now;
          stalled = false;
          const inferenceStartedAt = this.deps.now();
          const frame = smoother.push(estimator.detect(this.video, Math.max(0, now - startedAt)));
          inferenceDurationMs += Math.max(0, this.deps.now() - inferenceStartedAt);
          if (!loggedFirstPose && frame.imageLandmarks.length > 0) {
            loggedFirstPose = true;
            this.trace("first-pose", { landmarkCount: frame.imageLandmarks.length });
          }
          let tracking = assessShoulderTracking(frame);
          let leftDegrees: number | null = null;
          let rightDegrees: number | null = null;
          if (tracking.status === "ready") {
            leftDegrees = shoulderElevation(frame, "left", width, height);
            rightDegrees = shoulderElevation(frame, "right", width, height);
            if (leftDegrees === null || rightDegrees === null) {
              tracking = { ...tracking, status: "limited", message: "Assessment paused. Move back so your upper body is clearly visible." };
              leftDegrees = null;
              rightDegrees = null;
            }
          }
          const callbackStartedAt = this.deps.now();
          this.callbacks.onFrame(frame, width, height);
          callbackDurationMs += Math.max(0, this.deps.now() - callbackStartedAt);
          measuredFrames += 1;
          // A session may synchronously stop the tracker after its final repetition.
          if (this.active !== run) return;
          frameTimes.push(now);
          frameTimes = frameTimes.filter((time) => time >= now - 1000);
          const span = now - frameTimes[0];
          const inferenceFps = span >= 400 ? (frameTimes.length - 1) * 1000 / span : null;
          publish({ stage: "running", tracking, leftDegrees, rightDegrees, inferenceFps }, now);
          const windowDurationMs = now - performanceWindowStartedAt;
          if (windowDurationMs >= 5000) {
            const memory = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize ?? null;
            const playbackQuality = typeof this.video.getVideoPlaybackQuality === "function" ? this.video.getVideoPlaybackQuality() : null;
            this.trace("performance-window", {
              inferenceFps: Math.round((measuredFrames * 1000 / windowDurationMs) * 10) / 10,
              overlayCallbackFps: Math.round((measuredFrames * 1000 / windowDurationMs) * 10) / 10,
              inferenceMeanMs: measuredFrames ? Math.round(inferenceDurationMs / measuredFrames * 100) / 100 : 0,
              frameCallbackMeanMs: measuredFrames ? Math.round(callbackDurationMs / measuredFrames * 100) / 100 : 0,
              snapshotsPerSecond: Math.round(snapshotPublishes * 1000 / windowDurationMs * 10) / 10,
              jsHeapUsedBytes: memory,
              browserDroppedVideoFrames: playbackQuality?.droppedVideoFrames ?? null,
              browserTotalVideoFrames: playbackQuality?.totalVideoFrames ?? null,
              oneInferenceAndOverlayCallbackPerAcceptedFrame: true,
            });
            performanceWindowStartedAt = now;
            measuredFrames = 0;
            inferenceDurationMs = 0;
            callbackDurationMs = 0;
            snapshotPublishes = 0;
          }
        } else if (now - lastFrameAt >= 1000 && !stalled) {
          // A frozen or muted video must not leave an old angle on screen.
          stalled = true;
          frameTimes = [];
          smoother.reset();
          this.callbacks.onFrame(null, width, height);
          this.callbacks.onSnapshot({
            ...INITIAL_SNAPSHOT, stage: "running",
            tracking: { ...INITIAL_SNAPSHOT.tracking, message: "Camera frames interrupted. Check your camera." },
          });
          previousStatus = "lost";
          lastPublished = now;
        }
      } catch {
        this.fail(run, { code: "tracking_unavailable", message: "Pose tracking stopped unexpectedly. Retry to restart the tracker.", recoverable: true });
        return;
      }
      if (this.active === run) run.animationId = this.deps.requestFrame(tick);
    };

    run.animationId = this.deps.requestFrame(tick);
  }

  private trace(event: string, details: DiagnosticDetails): void {
    this.deps.diagnostic?.(event, details);
    if (process.env.NODE_ENV === "development") console.debug("[Kinora tracker]", event, details);
  }
}
