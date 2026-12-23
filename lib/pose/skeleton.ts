import type { PoseFrame } from "@/types/contracts";
import { indexLandmarks, landmarkConfidence } from "./landmarks";

const CONNECTIONS = [
  ["left_shoulder", "right_shoulder"], ["left_shoulder", "left_elbow"],
  ["left_elbow", "left_wrist"], ["right_shoulder", "right_elbow"],
  ["right_elbow", "right_wrist"], ["left_shoulder", "left_hip"],
  ["right_shoulder", "right_hip"], ["left_hip", "right_hip"],
  ["left_hip", "left_knee"], ["left_knee", "left_ankle"],
  ["right_hip", "right_knee"], ["right_knee", "right_ankle"],
  ["left_ankle", "left_heel"], ["left_heel", "left_foot_index"],
  ["right_ankle", "right_heel"], ["right_heel", "right_foot_index"],
] as const;
const DISPLAYED_JOINTS = new Set<string>(CONNECTIONS.flat());
const DRAW_CONFIDENCE = 0.65;

/** Draw directly into a video-sized canvas. The UI mirrors video and canvas together. */
export function renderSkeleton(
  canvas: HTMLCanvasElement, frame: PoseFrame | null, width: number, height: number,
): void {
  if (width > 0 && height > 0 && (canvas.width !== width || canvas.height !== height)) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.clearRect(0, 0, canvas.width, canvas.height);
  if (!frame || width <= 0 || height <= 0) return;
  const points = indexLandmarks(frame.imageLandmarks);
  const scale = Math.max(1, width / 640);
  context.lineCap = "round";
  context.lineJoin = "round";
  for (const [from, to] of CONNECTIONS) {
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
}
