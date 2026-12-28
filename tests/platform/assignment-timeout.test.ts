import { describe, expect, it } from "vitest";
import { AssignmentSaveTimeoutError, withAssignmentSaveTimeout } from "@/lib/services/assignment-timeout";

describe("therapist assignment request deadline", () => {
  it("aborts a stalled request and returns a recoverable timeout instead of staying pending", async () => {
    let observedSignal: AbortSignal | undefined;
    const request = withAssignmentSaveTimeout((signal) => {
      observedSignal = signal;
      return new Promise<never>(() => undefined);
    }, 5);

    await expect(request).rejects.toBeInstanceOf(AssignmentSaveTimeoutError);
    expect(observedSignal?.aborted).toBe(true);
  });

  it("preserves a successful assignment result and clears its deadline", async () => {
    const result = await withAssignmentSaveTimeout(async (signal) => {
      expect(signal.aborted).toBe(false);
      return { exerciseId: "exercise", prescriptionId: "prescription" };
    }, 100);

    expect(result).toEqual({ exerciseId: "exercise", prescriptionId: "prescription" });
  });
});
