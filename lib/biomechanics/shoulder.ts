import type { PoseFrame, TrackingAssessment } from "@/types/contracts";
import { indexLandmarks, landmarkConfidence } from "@/lib/pose/landmarks";

export type ArmSide = "left" | "right";
type Vector = { x: number; y: number };

export const READY_CONFIDENCE = 0.65;
const TORSO = ["left_shoulder", "right_shoulder", "left_hip", "right_hip"] as const;
export const REQUIRED_LANDMARKS = [...TORSO, "left_elbow", "right_elbow"] as const;

/** Confidence is the weakest required joint, not a clinical accuracy percentage. */
export function assessShoulderTracking(
  frame: PoseFrame,
  side?: ArmSide,
): TrackingAssessment {
  const points = indexLandmarks(frame.imageLandmarks);
  const required = side ? [...TORSO, `${side}_elbow`] : REQUIRED_LANDMARKS;
  const scores = required.map((name) => landmarkConfidence(points.get(name)));
  const missingLandmarks = required.filter((_, index) => scores[index] < READY_CONFIDENCE);
  const confidence = Math.min(...scores);
  if (!missingLandmarks.length) return { status: "ready", confidence, missingLandmarks };
  const lost = scores.filter((score) => score >= 0.4).length < 3;
  return {
    status: lost ? "lost" : "limited", confidence, missingLandmarks,
    message: lost ? "Step into view so your shoulders, elbows and hips are visible."
      : "Assessment paused. Keep your shoulders, elbows and hips visible.",
  };
}

/** Included angle, with null for a zero-length or invalid vector. */
export function angleBetween(a: Vector, b: Vector): number | null {
  const aLength = Math.hypot(a.x, a.y);
  const bLength = Math.hypot(b.x, b.y);
  if (!Number.isFinite(aLength) || !Number.isFinite(bLength) || aLength < 1e-8 || bLength < 1e-8) return null;
  const cosine = (a.x / aLength) * (b.x / bLength) + (a.y / aLength) * (b.y / bLength);
  return Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI;
}

/**
 * Front-view projected shoulder elevation: upper arm vs torso-down vector.
 * 0° arm down, 90° arm level, 180° overhead. Correct normalised coordinates
 * for video aspect ratio. Display mirroring never changes anatomical side.
 */
export function shoulderElevation(
  frame: PoseFrame, side: ArmSide, width: number, height: number,
): number | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  if (assessShoulderTracking(frame, side).status !== "ready") return null;
  const map = indexLandmarks(frame.imageLandmarks);
  const ls = map.get("left_shoulder")!;
  const rs = map.get("right_shoulder")!;
  const lh = map.get("left_hip")!;
  const rh = map.get("right_hip")!;
  const shoulder = map.get(`${side}_shoulder`)!;
  const elbow = map.get(`${side}_elbow`)!;
  const aspect = width / height;
  const torsoDown = {
    x: ((lh.x + rh.x - ls.x - rs.x) / 2) * aspect,
    y: (lh.y + rh.y - ls.y - rs.y) / 2,
  };
  const upperArm = {
    x: (elbow.x - shoulder.x) * aspect,
    y: elbow.y - shoulder.y,
  };
  // Tiny image-space segments cannot generate meaningful numerical readings.
  if (Math.hypot(torsoDown.x, torsoDown.y) < 0.01 || Math.hypot(upperArm.x, upperArm.y) < 0.01) return null;
  return angleBetween(torsoDown, upperArm);
}
