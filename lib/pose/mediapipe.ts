import type { PoseEstimator } from "./estimator";
import { makePoseFrame } from "./landmarks";
import { getMediaPipeWasmBaseUrl, MEDIAPIPE_MODEL_ASSET_PATH } from "./mediapipe-assets";
import { withKnownTFLiteInfoFiltered, withKnownTFLiteInfoFilteredAsync } from "./media-pipeline-diagnostics";

/** Called only in the browser, after a user requests the live tracker. */
export async function createMediaPipeEstimator(): Promise<PoseEstimator> {
  const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
  const model = await withKnownTFLiteInfoFilteredAsync(async () => {
    const files = await FilesetResolver.forVisionTasks(getMediaPipeWasmBaseUrl(window.location.origin));
    return PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: new URL(MEDIAPIPE_MODEL_ASSET_PATH, window.location.origin).toString(), delegate: "CPU" },
      runningMode: "VIDEO",
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputSegmentationMasks: false,
    });
  });
  return {
    detect(video, timestampMs) {
      const result = withKnownTFLiteInfoFiltered(() => model.detectForVideo(video, timestampMs));
      return makePoseFrame(result.landmarks[0] ?? [], result.worldLandmarks[0], timestampMs);
    },
    close() { model.close(); },
  };
}
