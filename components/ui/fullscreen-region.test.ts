import { describe, expect, it } from "vitest";
import { fullscreenIsActive, fullscreenButtonLabel } from "@/lib/ui/fullscreen-state";

describe("fullscreen state synchronization", () => {
  it("follows native browser fullscreen entry and Escape exit", () => {
    expect(fullscreenIsActive(true, false)).toBe(true);
    expect(fullscreenIsActive(false, false)).toBe(false);
  });

  it("keeps the viewport fallback active until explicitly minimised", () => {
    expect(fullscreenIsActive(false, true)).toBe(true);
    expect(fullscreenButtonLabel(fullscreenIsActive(false, true), "patient camera")).toBe("Minimise patient camera");
    expect(fullscreenIsActive(false, false)).toBe(false);
  });
});
