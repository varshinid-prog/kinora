import { describe, expect, it } from "vitest";
import { makeSyntheticReference } from "@/lib/motion/synthetic-demo";
import { canvasBackingDimensions } from "@/lib/pose/skeleton";
import { mapSkeletonX, stableSkeletonViewBox } from "@/lib/pose/skeleton-svg";

describe("responsive skeletal rendering geometry", () => {
  it("frames every confident point in the complete reference sequence", () => {
    const motion = makeSyntheticReference("right");
    const viewBox = stableSkeletonViewBox(motion);
    const points = motion.frames.flatMap((frame) => frame.landmarks.filter((point) => Math.min(point.visibility, point.presence ?? point.visibility) >= 0.65));
    expect(points.length).toBeGreaterThan(0);
    for (const point of points) {
      expect(point.x).toBeGreaterThanOrEqual(viewBox.x - 1e-8);
      expect(point.x).toBeLessThanOrEqual(viewBox.x + viewBox.width + 1e-8);
      expect(point.y).toBeGreaterThanOrEqual(viewBox.y - 1e-8);
      expect(point.y).toBeLessThanOrEqual(viewBox.y + viewBox.height + 1e-8);
    }
    expect(viewBox.width / viewBox.height).toBeCloseTo(4 / 3, 1);
  });

  it("mirrors presentation coordinates without changing anatomical side labels", () => {
    const viewBox = { x: 0.1, y: 0.1, width: 0.8, height: 0.6 };
    expect(mapSkeletonX(0.2, viewBox, false)).toBeCloseTo(0.2);
    expect(mapSkeletonX(0.2, viewBox, true)).toBeCloseTo(0.8);
  });

  it("sizes live canvas backing stores for displayed dimensions and bounds high-DPI allocation", () => {
    expect(canvasBackingDimensions(640, 480, 1200, 900, 2)).toEqual({ width: 2400, height: 1800 });
    expect(canvasBackingDimensions(640, 480, 600, 450, 3)).toEqual({ width: 1280, height: 960 });
    const large = canvasBackingDimensions(3840, 2160, 3840, 2160, 2);
    expect(large.width).toBeLessThanOrEqual(4096);
    expect(large.height).toBeLessThanOrEqual(4096);
    expect(large.width * large.height).toBeLessThanOrEqual(9_000_000);
  });
});
