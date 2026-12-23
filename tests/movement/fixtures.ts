import type { Landmark, PoseFrame } from "@/types/contracts";

/** Synthetic front-view geometry, not recorded patient data. */
export function syntheticPose(timestampMs = 0): PoseFrame {
  const point = (name: string, x: number, y: number): Landmark => ({ name, x, y, visibility: 0.95, presence: 0.95 });
  return {
    timestampMs, mirroredForDisplay: true,
    imageLandmarks: [
      point("left_shoulder", 0.6, 0.3), point("right_shoulder", 0.4, 0.3),
      point("left_hip", 0.6, 0.65), point("right_hip", 0.4, 0.65),
      point("left_elbow", 0.8, 0.3), point("right_elbow", 0.4, 0.55),
    ],
  };
}
