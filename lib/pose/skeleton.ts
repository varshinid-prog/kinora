import type { PoseFrame } from "@/types/contracts";
import { indexLandmarks, landmarkConfidence } from "./landmarks";
import { targetArmPixels, type RetargetedPose } from "@/lib/twin/retarget";

export const SKELETON_CONNECTIONS = [
  ["left_shoulder", "right_shoulder"], ["left_shoulder", "left_elbow"],
  ["left_elbow", "left_wrist"], ["right_shoulder", "right_elbow"],
  ["right_elbow", "right_wrist"], ["left_shoulder", "left_hip"],
  ["right_shoulder", "right_hip"], ["left_hip", "right_hip"],
  ["left_hip", "left_knee"], ["left_knee", "left_ankle"],
  ["right_hip", "right_knee"], ["right_knee", "right_ankle"],
  ["left_ankle", "left_heel"], ["left_heel", "left_foot_index"],
  ["right_ankle", "right_heel"], ["right_heel", "right_foot_index"],
] as const;
export const DISPLAYED_JOINTS = new Set<string>(SKELETON_CONNECTIONS.flat());
const DRAW_CONFIDENCE = 0.65;

export function canvasBackingDimensions(width: number, height: number, displayWidth: number, displayHeight: number, devicePixelRatio: number) {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const fittedScale = displayWidth > 0 && displayHeight > 0 ? Math.min(displayWidth / width, displayHeight / height) : 1;
  const dpr = Math.min(Math.max(devicePixelRatio || 1, 1), 2);
  const requestedScale = Math.max(1, fittedScale) * dpr;
  const pixelBoundScale = Math.min(4096 / Math.max(width, height), Math.sqrt(9_000_000 / (width * height)));
  const scale = Math.max(.25, Math.min(requestedScale, pixelBoundScale));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Draw directly into a video-sized canvas. The UI mirrors video and canvas together. */
export function renderSkeleton(
  canvas: HTMLCanvasElement, frame: PoseFrame | null, width: number, height: number, target?: RetargetedPose,
): void {
  if (width <= 0 || height <= 0) return;
  const bounds = canvas.getBoundingClientRect();
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const backing = canvasBackingDimensions(width, height, bounds.width, bounds.height, dpr);
  const backingWidth = backing.width;
  const backingHeight = backing.height;
  if (canvas.width !== backingWidth || canvas.height !== backingHeight) {
    canvas.width = backingWidth;
    canvas.height = backingHeight;
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  context.clearRect(0, 0, width, height);
  if (!frame || width <= 0 || height <= 0) return;
  const points = indexLandmarks(frame.imageLandmarks);
  const scale = Math.max(1, width / 640);
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const [from, to] of SKELETON_CONNECTIONS) {
    const a = points.get(from);
    const b = points.get(to);
    if (!a || !b || landmarkConfidence(a) < DRAW_CONFIDENCE || landmarkConfidence(b) < DRAW_CONFIDENCE) continue;
    context.beginPath();
    context.moveTo(a.x * width, a.y * height);
    context.lineTo(b.x * width, b.y * height);
    context.strokeStyle = "#173734";
    context.lineWidth = 6 * scale;
    context.stroke();
    context.strokeStyle = "#b9f3df";
    context.lineWidth = 3 * scale;
    context.stroke();
  }
  for (const point of frame.imageLandmarks) {
    if (!DISPLAYED_JOINTS.has(point.name) || landmarkConfidence(point) < DRAW_CONFIDENCE) continue;
    context.beginPath();
    context.arc(point.x * width, point.y * height, 4 * scale, 0, Math.PI * 2);
    context.fillStyle = "#fffefa";
    context.fill();
    context.strokeStyle = "#176c61";
    context.lineWidth = 2 * scale;
    context.stroke();
  }
  if (target && target.confidence >= DRAW_CONFIDENCE) {
    context.save();
    context.setLineDash([8 * scale, 6 * scale]);
    context.lineCap = "round";
    context.lineJoin = "round";
    for (const arm of targetArmPixels(frame, width, height, target)) {
      context.strokeStyle = "#b45b31";
      context.lineWidth = 4 * scale;
      context.beginPath(); context.moveTo(...arm.shoulder); context.lineTo(...arm.elbow); context.lineTo(...arm.wrist); context.stroke();
      for (const [x, y] of [arm.shoulder, arm.elbow, arm.wrist]) {
        context.beginPath(); context.arc(x, y, 5 * scale, 0, Math.PI * 2); context.fillStyle = "#fffefa"; context.fill();
        context.strokeStyle = "#b45b31"; context.lineWidth = 2 * scale; context.stroke();
      }
    }
    context.restore();
  }
}
