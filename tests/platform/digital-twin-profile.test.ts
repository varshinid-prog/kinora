import { describe, expect, it } from "vitest";
import { parseDigitalTwinProfile } from "@/lib/services/digital-twin-profile";

const proportions = { shoulderWidthRatio: 1, torsoLengthRatio: 1.8, upperArmLengthRatio: 0.72, forearmLengthRatio: 0.64, sampleCount: 24 };
const calibratedAt = "2026-12-24T12:00:00.000Z";

describe("persisted DigitalTwinProfile boundary", () => {
  it("returns the existing shared profile shape for a valid stored row", () => {
    expect(parseDigitalTwinProfile("4a634bdc-c364-463d-bc7d-df26624fa13d", proportions, calibratedAt, "1.0.0")).toEqual({
      patientId: "4a634bdc-c364-463d-bc7d-df26624fa13d", proportions, calibratedAt, schemaVersion: "1.0.0",
    });
  });

  it("normalizes the offset timestamp returned by PostgREST before exposing the profile to the renderer", () => {
    const parsed = parseDigitalTwinProfile("4a634bdc-c364-463d-bc7d-df26624fa13d", proportions,
      "2026-12-28T09:23:59.430+00:00", "1.0.0");
    expect(parsed?.calibratedAt).toBe("2026-12-28T09:23:59.430Z");
  });

  it("rejects stale versions, malformed ratios, sample counts and timestamps", () => {
    expect(parseDigitalTwinProfile("4a634bdc-c364-463d-bc7d-df26624fa13d", proportions, calibratedAt, "0.9.0")).toBeNull();
    expect(parseDigitalTwinProfile("4a634bdc-c364-463d-bc7d-df26624fa13d", { ...proportions, upperArmLengthRatio: 0 }, calibratedAt, "1.0.0")).toBeNull();
    expect(parseDigitalTwinProfile("4a634bdc-c364-463d-bc7d-df26624fa13d", { ...proportions, sampleCount: 2.5 }, calibratedAt, "1.0.0")).toBeNull();
    expect(parseDigitalTwinProfile("4a634bdc-c364-463d-bc7d-df26624fa13d", proportions, "not-a-date", "1.0.0")).toBeNull();
  });
});
