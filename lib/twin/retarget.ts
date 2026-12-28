import { observeAbductionPose } from "@/lib/biomechanics/abduction";
import { indexLandmarks } from "@/lib/pose/landmarks";
import type { AffectedSide, DigitalTwinProfile, ExerciseConstraints, MovementPhase, MotionFrame, PoseFrame } from "@/types/contracts";

export interface TwinDimensions { shoulderWidth: number; torsoLength: number; upperArmLength: number; forearmLength: number }
export interface RetargetedArm { side: "left" | "right"; elevationDegrees: number; elbowFlexionDegrees: number; shoulder: [number, number, number]; elbow: [number, number, number]; wrist: [number, number, number] }
export interface RetargetedPose { left?: RetargetedArm; right?: RetargetedArm; confidence: number; timestampMs: number }
export interface ReferenceTarget { frame: MotionFrame; pose: RetargetedPose }

const sides = (side: AffectedSide): readonly ("left" | "right")[] => side === "bilateral" ? ["left", "right"] : [side];

export function twinDimensions(profile: DigitalTwinProfile): TwinDimensions {
  const p = profile.proportions;
  return { shoulderWidth: p.shoulderWidthRatio / p.torsoLengthRatio, torsoLength: 1,
    upperArmLength: p.upperArmLengthRatio / p.torsoLengthRatio, forearmLength: p.forearmLengthRatio / p.torsoLengthRatio };
}

function effectiveTargetLimit(constraints?: ExerciseConstraints): number {
  if (!constraints) return 180;
  return Math.max(0, Math.min(constraints.targetMaxDegrees, constraints.prescribedMaxDegrees,
    constraints.rules.find((rule) => rule.key === "movement_limit" && rule.enabled)?.thresholdDegrees ?? 180));
}

export function makeTargetPose(profile: DigitalTwinProfile, affectedSide: AffectedSide, elevationDegrees: number,
  constraints?: ExerciseConstraints, timestampMs = 0): RetargetedPose {
  const dimensions = twinDimensions(profile);
  const angle = Math.max(0, Math.min(effectiveTargetLimit(constraints), Number.isFinite(elevationDegrees) ? elevationDegrees : 0));
  const left: RetargetedArm | undefined = affectedSide === "right" ? undefined : arm("left", angle, 0, dimensions);
  const right: RetargetedArm | undefined = affectedSide === "left" ? undefined : arm("right", angle, 0, dimensions);
  return { ...(left ? { left } : {}), ...(right ? { right } : {}), confidence: 1, timestampMs };
}

function arm(side: "left" | "right", elevationDegrees: number, elbowFlexionDegrees: number, dimensions: TwinDimensions): RetargetedArm {
  const sign = side === "left" ? 1 : -1;
  const x = sign * dimensions.shoulderWidth / 2;
  const angle = Math.max(0, Math.min(180, elevationDegrees)) * Math.PI / 180;
  const elbowAngle = Math.max(0, Math.min(150, elbowFlexionDegrees)) * Math.PI / 180;
  // Segment endpoints are local to the shoulder. Rendering and the live overlay
  // each anchor them at the patient's shoulder exactly once.
  const elbow: [number, number, number] = [sign * Math.sin(angle) * dimensions.upperArmLength,
    -Math.cos(angle) * dimensions.upperArmLength, 0];
  const forearmAngle = angle - sign * elbowAngle;
  const wrist: [number, number, number] = [elbow[0] + sign * Math.sin(forearmAngle) * dimensions.forearmLength,
    elbow[1] - Math.cos(forearmAngle) * dimensions.forearmLength, 0];
  return { side, elevationDegrees: Math.max(0, Math.min(180, elevationDegrees)), elbowFlexionDegrees,
    shoulder: [x, 0, 0], elbow, wrist };
}

export function retargetReferenceFrame(frame: MotionFrame, profile: DigitalTwinProfile, affectedSide: AffectedSide,
  constraints?: ExerciseConstraints): RetargetedPose | null {
  const poseFrame: PoseFrame = { timestampMs: frame.timestampMs, imageLandmarks: frame.landmarks, mirroredForDisplay: false };
  const observed = observeAbductionPose(poseFrame, affectedSide, true, 640, 480);
  if (observed.tracking.status !== "ready") return null;
  const limit = effectiveTargetLimit(constraints);
  const dimensions = twinDimensions(profile);
  const arms = Object.fromEntries(sides(affectedSide).map((side) => [side,
    arm(side, Math.min(observed.angles[side]!, limit), observed.elbowAngles[side]!, dimensions)])) as Pick<RetargetedPose, "left" | "right">;
  const neutral = makeTargetPose(profile, "bilateral", 0, constraints, frame.timestampMs);
  return { ...neutral, ...arms, confidence: observed.tracking.confidence, timestampMs: frame.timestampMs };
}

/** Selects a reference pose from the matching movement phase, never by unrelated wall-clock time. */
export function selectReferenceTarget(targets: readonly ReferenceTarget[], phase: MovementPhase, liveAngleDegrees: number): ReferenceTarget | null {
  if (!targets.length || !Number.isFinite(liveAngleDegrees)) return null;
  const peakIndex = targets.reduce((best, target, index) => {
    const angle = Math.max(target.pose.left?.elevationDegrees ?? 0, target.pose.right?.elevationDegrees ?? 0);
    const old = Math.max(targets[best].pose.left?.elevationDegrees ?? 0, targets[best].pose.right?.elevationDegrees ?? 0);
    return angle > old ? index : best;
  }, 0);
  let candidates = targets;
  if (phase === "raising") candidates = targets.slice(0, peakIndex + 1);
  else if (phase === "target") candidates = [targets[peakIndex]];
  else if (phase === "lowering") candidates = targets.slice(peakIndex);
  else candidates = targets.slice(0, Math.min(4, targets.length));
  return candidates.reduce((best, target) => {
    const targetAngle = Math.max(target.pose.left?.elevationDegrees ?? 0, target.pose.right?.elevationDegrees ?? 0);
    const bestAngle = Math.max(best.pose.left?.elevationDegrees ?? 0, best.pose.right?.elevationDegrees ?? 0);
    return Math.abs(targetAngle - liveAngleDegrees) < Math.abs(bestAngle - liveAngleDegrees) ? target : best;
  });
}

/** Converts a target's calibrated relative joints to image pixels anchored to live shoulders. */
export function targetArmPixels(frame: PoseFrame, width: number, height: number, pose: RetargetedPose): Array<{ side: "left" | "right"; shoulder: [number, number]; elbow: [number, number]; wrist: [number, number] }> {
  const points = indexLandmarks(frame.imageLandmarks);
  const ls = points.get("left_shoulder"), rs = points.get("right_shoulder");
  const lh = points.get("left_hip"), rh = points.get("right_hip");
  if (!ls || !rs || !lh || !rh || width <= 0 || height <= 0) return [];
  const torso = Math.hypot(((lh.x + rh.x - ls.x - rs.x) / 2) * width, ((lh.y + rh.y - ls.y - rs.y) / 2) * height);
  if (!Number.isFinite(torso) || torso < 1) return [];
  const mapped: Array<{ side: "left" | "right"; shoulder: [number, number]; elbow: [number, number]; wrist: [number, number] }> = [];
  for (const side of ["left", "right"] as const) {
    const target = pose[side];
    const shoulder = side === "left" ? ls : rs;
    if (!target || !shoulder) continue;
    const origin: [number, number] = [shoulder.x * width, shoulder.y * height];
    const scale = torso;
    mapped.push({ side, shoulder: origin,
      elbow: [origin[0] + target.elbow[0] * scale, origin[1] - target.elbow[1] * scale],
      wrist: [origin[0] + target.wrist[0] * scale, origin[1] - target.wrist[1] * scale] });
  }
  return mapped;
}
