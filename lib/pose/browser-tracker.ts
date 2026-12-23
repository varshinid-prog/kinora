import { LiveTracker, type TrackerCallbacks } from "./live-tracker";
import { createMediaPipeEstimator } from "./mediapipe";

export function createBrowserTracker(video: HTMLVideoElement, callbacks: TrackerCallbacks): LiveTracker {
  return new LiveTracker(video, {
    async getCamera() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error("Camera API unavailable");
      return navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "user" }, width: { ideal: 640 }, height: { ideal: 480 } },
      });
    },
    loadEstimator: createMediaPipeEstimator,
    now: () => performance.now(),
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (id) => cancelAnimationFrame(id),
  }, callbacks);
}
