import { describe, expect, it } from "vitest";
import type { SessionActivity } from "@/lib/services/workflows";
import { summarizeProgress } from "@/lib/services/analytics";

function session(overrides: Partial<SessionActivity> = {}): SessionActivity {
  return {
    id: "session-a", patientId: "patient-a", prescriptionId: "prescription-a", patientName: "Fictional Patient",
    exerciseTitle: "Shoulder abduction", exerciseType: "shoulder_abduction", affectedSide: "right",
    constraints: { targetMinDegrees: 60, targetMaxDegrees: 90, targetToleranceDegrees: 8, prescribedMaxDegrees: 110,
      maxTorsoDeviationDegrees: 10, maxElbowFlexionDegrees: 18, repetitions: 4, sets: 2, holdDurationMs: 500,
      rules: [{ key: "torso_deviation", enabled: true }] },
    startedAt: "2026-12-20T10:00:00.000Z", endedAt: "2026-12-20T10:01:00.000Z",
    completedRepetitions: 2, targetMetRepetitions: 1, stoppedByPatient: false, reportedDiscomfort: false,
    trackingQuality: 0.9, feedbackEvents: [], repetitions: [
      { ordinal: 1, startedAtMs: 0, completedAtMs: 1000, peakAngleDegrees: 70, durationMs: 1000, achievedTarget: true, withinPrescribedLimits: true, compensations: [] },
      { ordinal: 2, startedAtMs: 1200, completedAtMs: 2400, peakAngleDegrees: 105, durationMs: 1200, achievedTarget: false, withinPrescribedLimits: false,
        compensations: [{ rule: "movement_limit", observedDegrees: 105, thresholdDegrees: 110, timestampMs: 1800, message: "Observed limit flag." }] },
    ],
    ...overrides,
  };
}

describe("prescription-grouped progress summaries", () => {
  it("computes only stored counts, observed angles, tracking and flags", () => {
    const result = summarizeProgress([session()]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ prescribedRepetitionsTotal: 8, completedRepetitions: 2, targetMetRepetitions: 1, targetAttainmentPercent: 50, meanPeakAngleDegrees: 87.5, meanTrackingQuality: 0.9, compensationCount: 1 });
  });

  it("keeps different prescriptions separate and handles an empty-repetition session", () => {
    const result = summarizeProgress([
      session(),
      session({ id: "session-b", prescriptionId: "prescription-b", affectedSide: "left", exerciseTitle: "Other prescription", repetitions: [], completedRepetitions: 0, targetMetRepetitions: 0, trackingQuality: null, startedAt: "2026-12-21T10:00:00.000Z" }),
    ]);
    expect(result).toHaveLength(2);
    expect(result.find((item) => item.prescriptionId === "prescription-b")?.sessions[0].targetAttainmentPercent).toBeNull();
    expect(result.find((item) => item.prescriptionId === "prescription-b")).toMatchObject({ meanPeakAngleDegrees: null, prescribedRepetitionsTotal: 8 });
  });

  it("orders points oldest to newest within each prescription", () => {
    const result = summarizeProgress([session({ id: "newer", startedAt: "2026-12-22T10:00:00.000Z" }), session()]);
    expect(result[0].sessions.map((point) => point.id)).toEqual(["session-a", "newer"]);
  });
});
