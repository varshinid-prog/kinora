import type { PoseEstimator } from "./estimator";
import { makePoseFrame } from "./landmarks";

// Keep runtime assets version-aligned with the exact dependency in package.json.
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

/** Called only in the browser, after a user requests the live tracker. */
export async function createMediaPipeEstimator(): Promise<PoseEstimator> {
  const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks(WASM_URL);
  const model = await PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
    runningMode: "VIDEO",
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
    outputSegmentationMasks: false,
  });
  return {
    detect(video, timestampMs) {
      const result = model.detectForVideo(video, timestampMs);
      return makePoseFrame(result.landmarks[0] ?? [], result.worldLandmarks[0], timestampMs);
    },
    close() { model.close(); },
  };
}
