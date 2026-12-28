import type { Landmark, PoseFrame } from "@/types/contracts";
import { indexLandmarks, landmarkConfidence } from "./landmarks";

const MIN_CONFIDENCE = 0.65;
const MAX_GAP_MS = 250;
const TIME_CONSTANT_MS = 70;

function smoothLandmarks(current: Landmark[], previous: Landmark[], alpha: number): Landmark[] {
  const oldByName = indexLandmarks(previous);
  return current.map((point) => {
    const old = oldByName.get(point.name);
    if (!old || landmarkConfidence(point) < MIN_CONFIDENCE || landmarkConfidence(old) < MIN_CONFIDENCE) {
      return point;
    }
    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    return {
      ...point,
      x: lerp(old.x, point.x),
      y: lerp(old.y, point.y),
      ...(old.z !== undefined && point.z !== undefined ? { z: lerp(old.z, point.z) } : {}),
    };
  });
}

/** Time-aware EMA; confidence is never smoothed and disappeared joints are never imputed. */
export class PoseSmoother {
  private previous: PoseFrame | undefined;

  push(frame: PoseFrame): PoseFrame {
    const previous = this.previous;
    const delta = previous ? frame.timestampMs - previous.timestampMs : 0;
    if (!previous || delta <= 0 || delta > MAX_GAP_MS) {
      this.previous = frame;
      return frame;
    }

    const alpha = 1 - Math.exp(-delta / TIME_CONSTANT_MS);
    const smoothed: PoseFrame = {
      ...frame,
      imageLandmarks: smoothLandmarks(frame.imageLandmarks, previous.imageLandmarks, alpha),
      ...(frame.worldLandmarks ? {
        worldLandmarks: smoothLandmarks(frame.worldLandmarks, previous.worldLandmarks ?? [], alpha),
      } : {}),
    };
    this.previous = smoothed;
    return smoothed;
  }

  reset(): void {
    this.previous = undefined;
  }
}
