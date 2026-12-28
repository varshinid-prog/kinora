import { describe, expect, it, vi } from "vitest";
import type { PoseEstimator } from "@/lib/pose/estimator";
import { LiveTracker, type TrackerDependencies } from "@/lib/pose/live-tracker";
import { CALIBRATION_MIN_FRAMES, ProportionCalibrator } from "@/lib/twin/calibration";
import type { PoseFrame } from "@/types/contracts";
import { syntheticPose } from "./fixtures";

class FakeTrack extends EventTarget {
  readyState = "live";
  stop = vi.fn(() => { this.readyState = "ended"; });
}

class FakeVideo extends EventTarget {
  srcObject: MediaStream | null = null;
  videoWidth = 640;
  videoHeight = 480;
  currentTime = 0;
  readyState = 2;
  play = vi.fn(async () => undefined);
  pause = vi.fn();
}

function neutralFrame(timestampMs: number): PoseFrame {
  const points = [
    ["left_shoulder", .44, .30], ["right_shoulder", .56, .30], ["left_hip", .46, .55], ["right_hip", .54, .55],
    ["left_elbow", .42, .43], ["right_elbow", .58, .43], ["left_wrist", .40, .55], ["right_wrist", .60, .55],
  ] as const;
  return { timestampMs, mirroredForDisplay: true, imageLandmarks: points.map(([name, x, y]) => ({ name, x, y, visibility: .95, presence: .95 })) };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

function harness() {
  const track = new FakeTrack();
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream;
  const video = new FakeVideo();
  const estimator: PoseEstimator = {
    detect: vi.fn((_, timestamp) => syntheticPose(timestamp)),
    close: vi.fn(),
  };
  let now = 0;
  let nextId = 0;
  const queue = new Map<number, FrameRequestCallback>();
  const deps: TrackerDependencies = {
    getCamera: vi.fn(async () => stream),
    loadEstimator: vi.fn(async () => estimator),
    requestFrame(callback) { queue.set(++nextId, callback); return nextId; },
    cancelFrame(id) { queue.delete(id); },
    now: () => now,
  };
  const onSnapshot = vi.fn();
  const onFrame = vi.fn();
  const onError = vi.fn();
  const diagnostic = vi.fn();
  deps.diagnostic = diagnostic;
  const controller = new LiveTracker(video as unknown as HTMLVideoElement, deps, { onSnapshot, onFrame, onError });
  function step(ms: number, freshFrame = true) {
    now += ms;
    if (freshFrame) video.currentTime += ms / 1000;
    const callbacks = [...queue.values()];
    queue.clear();
    callbacks.forEach((callback) => callback(now));
  }
  return { track, stream, video, estimator, deps, diagnostic, queue, onSnapshot, onFrame, onError, controller, step };
}

describe("LiveTracker lifecycle", () => {
  it("starts exactly one stream/model and infers only fresh frames, then releases everything", async () => {
    const h = harness();
    await h.controller.start();
    await h.controller.start();
    expect(h.deps.getCamera).toHaveBeenCalledTimes(1);
    expect(h.video.srcObject).toBe(h.stream);
    expect(h.onSnapshot.mock.calls.map(([state]) => state.stage)).toEqual(["requesting-camera", "loading-model", "running"]);
    h.step(50);
    h.step(50, false);
    expect(h.estimator.detect).toHaveBeenCalledTimes(1);
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({ leftDegrees: 90, rightDegrees: 0 }));
    h.controller.stop();
    expect(h.track.stop).toHaveBeenCalledTimes(1);
    expect(h.estimator.close).toHaveBeenCalledTimes(1);
    expect(h.video.srcObject).toBeNull();
    expect(h.queue.size).toBe(0);
    expect(h.onFrame).toHaveBeenLastCalledWith(null, 0, 0);
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({ stage: "idle" }));
  });

  it("reports bounded inference, overlay callback and React snapshot rates during a live performance window", async () => {
    const h = harness();
    await h.controller.start();
    for (let index = 0; index < 126; index += 1) h.step(40);
    const report = h.diagnostic.mock.calls.find(([event]) => event === "performance-window");
    expect(report?.[1]).toMatchObject({
      inferenceFps: expect.any(Number),
      overlayCallbackFps: expect.any(Number),
      inferenceMeanMs: expect.any(Number),
      frameCallbackMeanMs: expect.any(Number),
      snapshotsPerSecond: expect.any(Number),
      oneInferenceAndOverlayCallbackPerAcceptedFrame: true,
    });
    expect((report?.[1] as { inferenceFps: number }).inferenceFps).toBeGreaterThan(20);
    expect((report?.[1] as { snapshotsPerSecond: number }).snapshotsPerSecond).toBeLessThan(10);
    h.controller.dispose();
  });

  it("does not publish a stale running snapshot when a session stops inside its frame callback", async () => {
    const h = harness();
    await h.controller.start();
    h.onFrame.mockImplementationOnce(() => h.controller.stop());
    h.step(50);
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({ stage: "idle" }));
    expect(h.queue.size).toBe(0);
    expect(h.track.stop).toHaveBeenCalledTimes(1);
  });

  it("reports permission denial and supports a new attempt", async () => {
    const h = harness();
    vi.mocked(h.deps.getCamera).mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"));
    await h.controller.start();
    expect(h.onError).toHaveBeenLastCalledWith(expect.objectContaining({ code: "camera_permission_denied", recoverable: true }));
    expect(h.deps.loadEstimator).not.toHaveBeenCalled();
    await h.controller.start();
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({ stage: "running" }));
    h.controller.dispose();
  });

  it("reports an unavailable camera without loading a model", async () => {
    const h = harness();
    vi.mocked(h.deps.getCamera).mockRejectedValueOnce(new DOMException("Missing", "NotFoundError"));
    await h.controller.start();
    expect(h.onError).toHaveBeenLastCalledWith(expect.objectContaining({ code: "camera_unavailable" }));
    expect(h.deps.loadEstimator).not.toHaveBeenCalled();
  });

  it("stops the stream when the model fails to load", async () => {
    const h = harness();
    vi.mocked(h.deps.loadEstimator).mockRejectedValueOnce(new Error("Offline"));
    await h.controller.start();
    expect(h.onError).toHaveBeenLastCalledWith(expect.objectContaining({ code: "model_load_failed" }));
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({ stage: "error", error: expect.objectContaining({ code: "model_load_failed" }) }));
    expect(h.track.stop).toHaveBeenCalledTimes(1);
    expect(h.video.srcObject).toBeNull();
  });

  it("keeps model initialization failures distinct and permits a clean retry", async () => {
    const h = harness();
    const retryTrack = new FakeTrack();
    const retryStream = { getVideoTracks: () => [retryTrack], getTracks: () => [retryTrack] } as unknown as MediaStream;
    vi.mocked(h.deps.getCamera)
      .mockImplementationOnce(async () => h.stream)
      .mockImplementationOnce(async () => retryStream);
    vi.mocked(h.deps.loadEstimator).mockRejectedValueOnce(new Error("WASM could not initialize"));
    await h.controller.start();
    expect(h.onError).toHaveBeenLastCalledWith(expect.objectContaining({ code: "model_load_failed" }));
    expect(h.onError).not.toHaveBeenLastCalledWith(expect.objectContaining({ code: "camera_permission_denied" }));
    expect(h.track.stop).toHaveBeenCalledTimes(1);
    expect(h.video.srcObject).toBeNull();

    await h.controller.start();
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({ stage: "running" }));
    expect(h.deps.getCamera).toHaveBeenCalledTimes(2);
    h.controller.dispose();
    expect(retryTrack.stop).toHaveBeenCalledTimes(1);
    expect(h.estimator.close).toHaveBeenCalledTimes(1);
  });

  it("releases a camera permission response that arrives after stop", async () => {
    const h = harness();
    const pending = deferred<MediaStream>();
    vi.mocked(h.deps.getCamera).mockReturnValueOnce(pending.promise);
    const start = h.controller.start();
    h.controller.stop();
    pending.resolve(h.stream);
    await start;
    expect(h.track.stop).toHaveBeenCalledTimes(1);
    expect(h.deps.loadEstimator).not.toHaveBeenCalled();
    expect(h.video.srcObject).toBeNull();
  });

  it("closes a model that finishes initializing after disposal", async () => {
    const h = harness();
    const pending = deferred<PoseEstimator>();
    vi.mocked(h.deps.loadEstimator).mockReturnValueOnce(pending.promise);
    const start = h.controller.start();
    await vi.waitFor(() => expect(h.deps.loadEstimator).toHaveBeenCalled());
    h.controller.dispose();
    pending.resolve(h.estimator);
    await start;
    expect(h.track.stop).toHaveBeenCalledTimes(1);
    expect(h.estimator.close).toHaveBeenCalledTimes(1);
    expect(h.queue.size).toBe(0);
  });

  it("cancels asynchronous video startup without loading the model or leaking the stream", async () => {
    const h = harness();
    const pendingPlay = deferred<undefined>();
    h.video.play.mockReturnValueOnce(pendingPlay.promise);
    const startup = h.controller.start();
    await vi.waitFor(() => expect(h.video.srcObject).toBe(h.stream));
    h.controller.stop("calibration-cancelled");
    pendingPlay.resolve(undefined);
    await startup;
    expect(h.deps.loadEstimator).not.toHaveBeenCalled();
    expect(h.track.stop).toHaveBeenCalledTimes(1);
    expect(h.video.srcObject).toBeNull();
    expect(h.video.pause).toHaveBeenCalledTimes(1);
    expect(h.diagnostic).toHaveBeenCalledWith("cleanup", expect.objectContaining({ reason: "calibration-cancelled", streamAttached: true, hasEstimator: false }));
  });

  it("diagnoses first frame, first pose and the explicit teardown caller", async () => {
    const h = harness();
    await h.controller.start();
    h.step(50);
    expect(h.diagnostic).toHaveBeenCalledWith("first-video-frame", expect.objectContaining({ width: 640, height: 480 }));
    expect(h.diagnostic).toHaveBeenCalledWith("first-pose", expect.objectContaining({ landmarkCount: expect.any(Number) }));
    h.controller.stop("calibration-saved");
    expect(h.diagnostic).toHaveBeenCalledWith("cleanup", expect.objectContaining({ reason: "calibration-saved", hasEstimator: true }));
  });

  it("keeps the live stream and graph active when stable calibration samples become reviewable", async () => {
    const h = harness();
    vi.mocked(h.estimator.detect).mockImplementation((_, timestamp) => neutralFrame(timestamp));
    const calibrator = new ProportionCalibrator("4a634bdc-c364-463d-bc7d-df26624fa13d");
    let draftReady = false;
    h.onFrame.mockImplementation((frame, width, height) => {
      if (!frame || draftReady) return;
      calibrator.add(frame, width, height);
      if (calibrator.result().ok) draftReady = true;
    });
    await h.controller.start();
    for (let sample = 0; sample < CALIBRATION_MIN_FRAMES && !draftReady; sample++) h.step(100);
    expect(draftReady).toBe(true);
    expect(h.video.srcObject).toBe(h.stream);
    expect(h.track.readyState).toBe("live");
    expect(h.estimator.close).not.toHaveBeenCalled();
    expect(h.queue.size).toBe(1);
    h.controller.stop("calibration-saved");
  });

  it("releases model and stream on camera disconnection", async () => {
    const h = harness();
    await h.controller.start();
    h.track.dispatchEvent(new Event("ended"));
    expect(h.onError).toHaveBeenLastCalledWith(expect.objectContaining({ code: "camera_unavailable" }));
    expect(h.estimator.close).toHaveBeenCalledTimes(1);
    expect(h.track.stop).toHaveBeenCalledTimes(1);
    expect(h.queue.size).toBe(0);
  });

  it("clears measurements immediately when tracking confidence is insufficient", async () => {
    const h = harness();
    await h.controller.start();
    h.step(50);
    const occluded = syntheticPose(100);
    occluded.imageLandmarks[4].visibility = 0.4;
    vi.mocked(h.estimator.detect).mockReturnValueOnce(occluded);
    h.step(50);
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({
      tracking: expect.objectContaining({ status: "limited" }), leftDegrees: null, rightDegrees: null,
    }));
    h.controller.dispose();
  });

  it("clears stale overlay and measurements when video frames freeze", async () => {
    const h = harness();
    await h.controller.start();
    h.step(50);
    h.step(1100, false);
    expect(h.onFrame).toHaveBeenLastCalledWith(null, 640, 480);
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({
      tracking: expect.objectContaining({ status: "lost" }), leftDegrees: null, rightDegrees: null,
    }));
    h.step(50);
    expect(h.onSnapshot).toHaveBeenLastCalledWith(expect.objectContaining({
      tracking: expect.objectContaining({ status: "ready" }), leftDegrees: 90,
    }));
    h.controller.dispose();
  });

  it("cleans up on inference error", async () => {
    const h = harness();
    vi.mocked(h.estimator.detect).mockImplementationOnce(() => { throw new Error("Inference failed"); });
    await h.controller.start();
    h.step(50);
    expect(h.onError).toHaveBeenLastCalledWith(expect.objectContaining({ code: "tracking_unavailable" }));
    expect(h.estimator.close).toHaveBeenCalledTimes(1);
    expect(h.track.stop).toHaveBeenCalledTimes(1);
  });
});
