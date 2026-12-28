import type { MotionFrame, ReferenceMotion } from "@/types/contracts";
import { DISPLAYED_JOINTS, SKELETON_CONNECTIONS } from "./skeleton";
import { landmarkConfidence } from "./landmarks";

export interface SkeletonViewBox { x: number; y: number; width: number; height: number }

/** One fixed frame derived from every valid tracked joint in the entire sequence. */
export function stableSkeletonViewBox(motion: ReferenceMotion): SkeletonViewBox {
  const points = motion.frames.flatMap((frame) => frame.landmarks.filter((point) =>
    DISPLAYED_JOINTS.has(point.name) && landmarkConfidence(point) >= 0.65));
  if (!points.length) return { x: 0, y: 0, width: 4 / 3, height: 1 };
  const padding = 0.065;
  let left = Math.max(0, Math.min(...points.map((point) => point.x)) - padding);
  let top = Math.max(0, Math.min(...points.map((point) => point.y)) - padding);
  const right = Math.min(1, Math.max(...points.map((point) => point.x)) + padding);
  const bottom = Math.min(1, Math.max(...points.map((point) => point.y)) + padding);
  let width = Math.max(.08, right - left);
  let height = Math.max(.08, bottom - top);
  const targetAspect = 4 / 3;
  if (width / height < targetAspect) {
    const expanded = Math.min(1.5, height * targetAspect);
    const center = (left + right) / 2;
    width = expanded;
    left = Math.max(-.25, center - width / 2);
  } else {
    const expanded = Math.min(1.5, width / targetAspect);
    const center = (top + bottom) / 2;
    height = expanded;
    top = Math.max(-.25, center - height / 2);
  }
  return { x: left, y: top, width, height };
}

interface SvgElements {
  outerBones: SVGLineElement[];
  innerBones: SVGLineElement[];
  joints: SVGCircleElement[];
}

const elements = new WeakMap<SVGSVGElement, SvgElements>();

function svgElements(svg: SVGSVGElement): SvgElements {
  let cached = elements.get(svg);
  if (!cached) {
    cached = {
      outerBones: Array.from(svg.querySelectorAll<SVGLineElement>("[data-bone-outer]")),
      innerBones: Array.from(svg.querySelectorAll<SVGLineElement>("[data-bone-inner]")),
      joints: Array.from(svg.querySelectorAll<SVGCircleElement>("[data-joint]")),
    };
    elements.set(svg, cached);
  }
  return cached;
}

function pointMap(frame: MotionFrame) {
  return new Map(frame.landmarks.map((point) => [point.name, point]));
}

export function mapSkeletonX(x: number, viewBox: SkeletonViewBox, mirrored: boolean): number {
  return mirrored ? 2 * viewBox.x + viewBox.width - x : x;
}

/** Update the vector nodes imperatively so playback stays out of React's render loop. */
export function updateSkeletonSvg(svg: SVGSVGElement, frame: MotionFrame | null, viewBox: SkeletonViewBox, mirrored = true): void {
  const nodes = svgElements(svg);
  const points = frame ? pointMap(frame) : new Map();
  for (let index = 0; index < SKELETON_CONNECTIONS.length; index += 1) {
    const [from, to] = SKELETON_CONNECTIONS[index];
    const start = points.get(from);
    const end = points.get(to);
    const visible = !!start && !!end && landmarkConfidence(start) >= 0.65 && landmarkConfidence(end) >= 0.65;
    for (const line of [nodes.outerBones[index], nodes.innerBones[index]]) {
      if (!line) continue;
      line.style.display = visible ? "" : "none";
      if (!visible || !start || !end) continue;
      line.setAttribute("x1", String(mapSkeletonX(start.x, viewBox, mirrored)));
      line.setAttribute("y1", String(start.y));
      line.setAttribute("x2", String(mapSkeletonX(end.x, viewBox, mirrored)));
      line.setAttribute("y2", String(end.y));
    }
  }
  for (const circle of nodes.joints) {
    const name = circle.dataset.joint;
    const point = name ? points.get(name) : undefined;
    const visible = !!point && landmarkConfidence(point) >= 0.65;
    circle.style.display = visible ? "" : "none";
    if (visible && point) {
      circle.setAttribute("cx", String(mapSkeletonX(point.x, viewBox, mirrored)));
      circle.setAttribute("cy", String(point.y));
    }
  }
}
