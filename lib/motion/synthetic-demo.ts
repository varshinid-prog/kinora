import type { AffectedSide, Landmark, PoseFrame, ReferenceMotion } from "@/types/contracts";
import { ReferenceRecorder } from "./recorder";

/** Fictional, deterministic 2D body geometry solely for development and tests. */
export function syntheticReferencePose(left: number, right: number, timestampMs: number, width = 640, height = 480): PoseFrame {
  const imageLandmarks: Landmark[] = [];
  const scale = Math.min(width / 640, height / 480);
  const point = (name: string, x: number, y: number) => imageLandmarks.push({
    name, x: (width / 2 + (x - 320) * scale) / width, y: (height / 2 + (y - 240) * scale) / height,
    visibility: .96, presence: .98,
  });
  for (const side of ["left", "right"] as const) {
    const sign = side === "left" ? 1 : -1;
    const angle = (side === "left" ? left : right) * Math.PI / 180;
    const sx = 320 + sign * 55, sy = 120;
    const dx = sign * Math.sin(angle), dy = Math.cos(angle);
    point(`${side}_shoulder`, sx, sy);
    point(`${side}_elbow`, sx + dx * 80, sy + dy * 80);
    point(`${side}_wrist`, sx + dx * 145, sy + dy * 145);
    point(`${side}_hip`, 320 + sign * 45, 270);
    point(`${side}_knee`, 320 + sign * 45, 350);
    point(`${side}_ankle`, 320 + sign * 45, 440);
  }
  return { timestampMs, imageLandmarks, mirroredForDisplay: true };
}

export const SYNTHETIC_REFERENCE_ANGLES = [0, 0, 0, 0, 20, 40, 60, 80, 80, 80, 60, 40, 20, 5, 0, 0, 0, 0];

export function makeSyntheticReference(side: AffectedSide): ReferenceMotion {
  const recorder = new ReferenceRecorder(side, "f87bf485-619e-4895-b01a-d25ffabfce65", "2026-01-01T00:00:00.000Z");
  SYNTHETIC_REFERENCE_ANGLES.forEach((angle, index) => recorder.push(syntheticReferencePose(
    side === "right" ? 0 : angle, side === "left" ? 0 : angle, index * 100), 640, 480));
  const motion = recorder.current.motion;
  if (!motion) throw new Error("Synthetic reference fixture invalid: " + recorder.current.message);
  return motion;
}
