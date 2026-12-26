import { afterEach, describe, expect, it, vi } from "vitest";
import { withKnownTFLiteInfoFiltered, withKnownTFLiteInfoFilteredAsync } from "@/lib/pose/media-pipeline-diagnostics";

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

  it("filters a runtime error handler captured during async MediaPipe initialization", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let capturedRuntimeError: typeof console.error | undefined;
    await withKnownTFLiteInfoFilteredAsync(async () => {
      capturedRuntimeError = console.error;
      await Promise.resolve();
    }, true);
    expect(capturedRuntimeError).toBeDefined();
    withKnownTFLiteInfoFiltered(() => {
      capturedRuntimeError?.("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.");
      capturedRuntimeError?.("Unrelated model failure");
    }, true);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("Unrelated model failure");
  });
});
