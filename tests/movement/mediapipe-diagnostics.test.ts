import { afterEach, describe, expect, it, vi } from "vitest";
import { withKnownTFLiteInfoFiltered } from "@/lib/pose/media-pipeline-diagnostics";

describe("MediaPipe development diagnostic filter", () => {
  afterEach(() => vi.restoreAllMocks());

  it("filters only the exact benign XNNPACK info line and forwards other errors", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    withKnownTFLiteInfoFiltered(() => {
      console.error("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.");
      console.error("Pose inference failed", new Error("camera frame invalid"));
    }, true);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("Pose inference failed", expect.any(Error));
  });

  it("restores console.error even when inference throws", () => {
    const original = console.error;
    expect(() => withKnownTFLiteInfoFiltered(() => { throw new Error("genuine inference failure"); }, true))
      .toThrow("genuine inference failure");
    expect(console.error).toBe(original);
  });

  it("does not patch the console outside development", () => {
    const original = console.error;
    withKnownTFLiteInfoFiltered(() => undefined, false);
    expect(console.error).toBe(original);
  });
});
