import { describe, expect, it } from "vitest";
import { makeSyntheticReference } from "@/lib/motion/synthetic-demo";
import { makeTargetPose, retargetReferenceFrame, selectReferenceTarget, targetArmPixels, twinDimensions, type ReferenceTarget } from "@/lib/twin/retarget";
import type { DigitalTwinProfile, ExerciseConstraints } from "@/types/contracts";

const profile: DigitalTwinProfile = { patientId: "4a634bdc-c364-463d-bc7d-df26624fa13d", calibratedAt: "2026-12-25T12:00:00.000Z", schemaVersion: "1.0.0",
  proportions: { shoulderWidthRatio: .32, torsoLengthRatio: .5, upperArmLengthRatio: .25, forearmLengthRatio: .25, sampleCount: 24 } };
const constraints: ExerciseConstraints = { targetMinDegrees: 40, targetMaxDegrees: 65, targetToleranceDegrees: 5, prescribedMaxDegrees: 80,
  maxTorsoDeviationDegrees: 12, maxElbowFlexionDegrees: 20, repetitions: 5, sets: 2, holdDurationMs: 300, rules: [{ key: "movement_limit", enabled: true, thresholdDegrees: 55 }] };

describe("proportion based reference retargeting", () => {
  it("scales articulated segment lengths by relative patient proportions", () => {
    const dimensions = twinDimensions(profile);
    expect(dimensions.torsoLength).toBe(1);
    expect(dimensions.upperArmLength).toBeCloseTo(.5);
    expect(dimensions.forearmLength).toBeCloseTo(.5);
    expect(dimensions.shoulderWidth).toBeCloseTo(.64);
  });

  it("keeps anatomical side and source timing while clamping to prescription", () => {
    const reference = makeSyntheticReference("left");
    const frame = reference.frames.find((sample) => sample.timestampMs === 600)!;
    const pose = retargetReferenceFrame(frame, profile, "left", constraints);
    expect(pose).not.toBeNull();
    expect(pose?.left?.elevationDegrees).toBeLessThanOrEqual(55);
    expect(pose?.left?.elevationDegrees).toBeGreaterThan(0);
    expect(pose?.right?.elevationDegrees).toBe(0);
    expect(pose?.timestampMs).toBe(frame.timestampMs);
  });

  it("creates prescribed target joints with bilateral anatomical sides and a hard cap", () => {
    const pose = makeTargetPose(profile, "bilateral", 130, constraints);
    expect(pose.left?.side).toBe("left");
    expect(pose.right?.side).toBe("right");
    expect(pose.left?.elevationDegrees).toBe(55);
    expect(pose.left?.elbow[0]).toBeGreaterThan(pose.left!.shoulder[0]);
    expect(pose.right?.elbow[0]).toBeLessThan(pose.right!.shoulder[0]);
  });

  it("keeps limb segments shoulder-relative and rejects unreliable reference landmarks", () => {
    const pose = makeTargetPose(profile, "left", 90);
    const left = pose.left!;
    expect(Math.hypot(left.elbow[0], left.elbow[1])).toBeCloseTo(twinDimensions(profile).upperArmLength);
    expect(Math.hypot(left.wrist[0] - left.elbow[0], left.wrist[1] - left.elbow[1])).toBeCloseTo(twinDimensions(profile).forearmLength);
    expect(left.shoulder[0]).toBeGreaterThan(0);
    const unreliable = makeSyntheticReference("left").frames[4];
    const lowConfidence = { ...unreliable, landmarks: unreliable.landmarks.map((landmark) => ({ ...landmark, visibility: .1 })) };
    expect(retargetReferenceFrame(lowConfidence, profile, "left", constraints)).toBeNull();
  });

  it("selects phase matched reference samples and maps calibrated joints to live pixels", () => {
    const reference = makeSyntheticReference("left");
    const targets = reference.frames.map((frame) => ({ frame, pose: retargetReferenceFrame(frame, profile, "left", constraints)! })) as ReferenceTarget[];
    const raising = selectReferenceTarget(targets, "raising", 35);
    const lowering = selectReferenceTarget(targets, "lowering", 35);
    expect(raising?.frame.timestampMs).toBeLessThan(900);
    expect(lowering?.frame.timestampMs).toBeGreaterThanOrEqual(700);
    const live = { timestampMs: 0, mirroredForDisplay: true, imageLandmarks: reference.frames[4].landmarks };
    const pixels = targetArmPixels(live, 640, 480, raising!.pose);
    expect(pixels).toHaveLength(2);
    expect(pixels[0].wrist[0]).toBeGreaterThan(pixels[0].shoulder[0]);
  });
});
