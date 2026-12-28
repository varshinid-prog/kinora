import type { Landmark, PoseFrame } from "@/types/contracts";

/** Stable anatomical names, independent of the mirrored selfie preview. */
export const POSE_LANDMARK_NAMES = [
  "nose", "left_eye_inner", "left_eye", "left_eye_outer", "right_eye_inner",
  "right_eye", "right_eye_outer", "left_ear", "right_ear", "mouth_left",
  "mouth_right", "left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
  "left_wrist", "right_wrist", "left_pinky", "right_pinky", "left_index",
  "right_index", "left_thumb", "right_thumb", "left_hip", "right_hip",
  "left_knee", "right_knee", "left_ankle", "right_ankle", "left_heel",
  "right_heel", "left_foot_index", "right_foot_index",
] as const;

// This structural input is deliberately independent of any vendor runtime types.
export interface EstimatedLandmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
  presence?: number;
}

function probability(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(1, Math.max(0, value)) : 0;
}

export function toLandmarks(points: readonly EstimatedLandmark[], imageSpace: boolean): Landmark[] {
  const landmarks: Landmark[] = [];
  POSE_LANDMARK_NAMES.forEach((name, index) => {
    const point = points[index];
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    // Out-of-frame points are missing, not clamped into a plausible-looking joint.
    if (imageSpace && (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1)) return;
    landmarks.push({
      name, x: point.x, y: point.y,
      ...(typeof point.z === "number" && Number.isFinite(point.z) ? { z: point.z } : {}),
      visibility: probability(point.visibility),
      ...(point.presence !== undefined ? { presence: probability(point.presence) } : {}),
    });
  });
  return landmarks;
}

export function landmarkConfidence(point: Landmark | undefined): number {
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return 0;
  return Math.min(probability(point.visibility), point.presence === undefined ? 1 : probability(point.presence));
}

export function indexLandmarks(points: readonly Landmark[]): Map<string, Landmark> {
  return new Map(points.map((point) => [point.name, point]));
}

export function makePoseFrame(
  image: readonly EstimatedLandmark[],
  world: readonly EstimatedLandmark[] | undefined,
  timestampMs: number,
): PoseFrame {
  return {
    timestampMs,
    imageLandmarks: toLandmarks(image, true),
    ...(world ? { worldLandmarks: toLandmarks(world, false) } : {}),
    mirroredForDisplay: true,
  };
}
