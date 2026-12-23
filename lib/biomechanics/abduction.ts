import type { AffectedSide, ExerciseConstraints, Landmark, PoseFrame, TrackingAssessment } from "@/types/contracts";
import { indexLandmarks, landmarkConfidence } from "@/lib/pose/landmarks";
import { angleBetween, READY_CONFIDENCE, type ArmSide } from "./shoulder";

const TORSO = ["left_shoulder", "right_shoulder", "left_hip", "right_hip"] as const;
type Vector = { x: number; y: number };
export type ArmAngles = Partial<Record<ArmSide, number>>;
export interface AbductionObservation {
  tracking: TrackingAssessment;
  angles: ArmAngles;
  elbowAngles: ArmAngles;
  torsoDeviationDegrees?: number;
}

export function assessedSides(side: AffectedSide): readonly ArmSide[] {
  return side === "bilateral" ? ["left", "right"] : [side];
}

export function ruleEnabled(constraints: ExerciseConstraints, key: ExerciseConstraints["rules"][number]["key"]): boolean {
  return constraints.rules.some((rule) => rule.key === key && rule.enabled);
}

function validImagePoint(point: Landmark | undefined): number {
  if (!point || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return 0;
  return landmarkConfidence(point);
}

function difference(a: Vector, b: Vector): Vector { return { x: a.x - b.x, y: a.y - b.y }; }
function length(v: Vector): number { return Math.hypot(v.x, v.y); }
function midpoint(a: Vector, b: Vector): Vector { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
function dot(a: Vector, b: Vector): number { return a.x * b.x + a.y * b.y; }

/** Guided frontal projection, not a clinically validated camera-orientation classifier. */
export function observeAbduction(
  frame: PoseFrame, side: AffectedSide, constraints: ExerciseConstraints, width: number, height: number,
): AbductionObservation {
  return observeAbductionPose(frame, side, ruleEnabled(constraints, "elbow_flexion"), width, height);
}

/** Shared frontal geometry for assessment and reference capture. Capture requires wrists. */
export function observeAbductionPose(
  frame: PoseFrame, side: AffectedSide, elbowRequired: boolean, width: number, height: number,
): AbductionObservation {
  const sides = assessedSides(side);
  const required = [...TORSO, ...sides.flatMap((arm) => [`${arm}_elbow`, ...(elbowRequired ? [`${arm}_wrist`] : [])])];
  const map = indexLandmarks(frame.imageLandmarks);
  const scores = required.map((name) => validImagePoint(map.get(name)));
  const confidence = Math.min(...scores);
  const missingLandmarks = required.filter((_, i) => scores[i] < READY_CONFIDENCE);
  const empty = (message: string, status: "limited" | "lost" = "limited"): AbductionObservation =>
    ({ tracking: { status, confidence, missingLandmarks, message }, angles: {}, elbowAngles: {} });

  if (missingLandmarks.length) return empty("Assessment paused. Keep your shoulders, hips and assessed arm in view.",
    scores.filter((score) => score >= 0.4).length < 3 ? "lost" : "limited");
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return empty("Assessment paused. Camera geometry is unavailable.");
  }

  const aspect = width / height;
  const point = (name: string): Vector => {
    const p = map.get(name)!;
    return { x: p.x * aspect, y: p.y };
  };
  const ls = point("left_shoulder"), rs = point("right_shoulder");
  const lh = point("left_hip"), rh = point("right_hip");
  const torso = difference(midpoint(lh, rh), midpoint(ls, rs));
  const torsoLength = length(torso);
  if (torsoLength < 0.04) return empty("Assessment paused. Move back so your upper body is clearly visible.");
  const down = { x: torso.x / torsoLength, y: torso.y / torsoLength };
  // A subject facing an unmirrored camera has anatomical left on image-right.
  const outwardLeft = { x: down.y, y: -down.x };
  const shoulderSpan = dot(difference(ls, rs), outwardLeft);
  const hipSpan = dot(difference(lh, rh), outwardLeft);
  if (shoulderSpan < torsoLength * 0.3 || hipSpan < torsoLength * 0.12 || down.y <= 0) {
    return empty("Assessment paused. Face the camera with both shoulders and hips visible.");
  }

  const angles: ArmAngles = {}, elbowAngles: ArmAngles = {};
  for (const arm of sides) {
    const shoulder = point(`${arm}_shoulder`);
    const elbow = point(`${arm}_elbow`);
    const upper = difference(elbow, shoulder);
    const angle = angleBetween(torso, upper);
    if (angle === null || length(upper) < 0.01) return empty("Assessment paused. Arm geometry is unclear.");
    const lateral = dot(upper, outwardLeft) * (arm === "left" ? 1 : -1);
    if (angle > 25 && lateral < -length(upper) * 0.15) {
      return empty("Assessment paused. Keep the assessed arm on its anatomical side.");
    }
    angles[arm] = angle;
    if (validImagePoint(map.get(`${arm}_wrist`)) >= READY_CONFIDENCE) {
      const forearm = difference(point(`${arm}_wrist`), elbow);
      const elbowAngle = angleBetween(difference(shoulder, elbow), forearm);
      if (elbowAngle !== null && length(forearm) >= 0.01) elbowAngles[arm] = 180 - elbowAngle;
    }
    if (elbowRequired && elbowAngles[arm] === undefined) return empty("Assessment paused. Keep the assessed elbow and wrist visible.");
  }
  const torsoDeviationDegrees = angleBetween(torso, { x: 0, y: 1 });
  if (torsoDeviationDegrees === null) return empty("Assessment paused. Torso geometry is unclear.");
  return { tracking: { status: "ready", confidence, missingLandmarks: [] }, angles, elbowAngles, torsoDeviationDegrees };
}
