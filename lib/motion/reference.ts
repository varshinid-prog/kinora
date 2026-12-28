import { z } from "zod";
import { contractVersion, motionFrameSchema, type AffectedSide, type Landmark, type MotionFrame, type PoseFrame, type ReferenceMotion } from "@/types/contracts";
import { assessedSides, observeAbductionPose } from "@/lib/biomechanics/abduction";
import { READY_CONFIDENCE } from "@/lib/biomechanics/shoulder";
import { landmarkConfidence } from "@/lib/pose/landmarks";

export const REFERENCE_WIDTH = 640;
export const REFERENCE_HEIGHT = 480;
export const MAX_REFERENCE_GAP_MS = 350;
export const MAX_REFERENCE_DURATION_MS = 20_000;
export const MAX_REFERENCE_FRAMES = 260;
export const SAMPLE_INTERVAL_MS = 80;
export const NEUTRAL_DEGREES = 15;
export const MIN_EXCURSION_DEGREES = 30;
export const NEUTRAL_HOLD_MS = 160;
const MIN_DURATION_MS = 350;
const EPSILON = 1e-6;

// Intentionally omit facial/hand detail and unvalidated depth estimates.
const JOINT_NAMES = new Set(["left_shoulder", "right_shoulder", "left_elbow", "right_elbow",
  "left_wrist", "right_wrist", "left_hip", "right_hip", "left_knee", "right_knee", "left_ankle", "right_ankle"]);

export function supportedReferenceSide(value: unknown): value is AffectedSide {
  return value === "left" || value === "right" || value === "bilateral";
}

/** Letterbox normalised image points into a fixed 4:3 plane without changing aspect or anatomy. */
export function referenceSample(frame: PoseFrame, side: AffectedSide, width: number, height: number): { sample: MotionFrame; low: number; high: number } | null {
  if (!Number.isFinite(frame.timestampMs) || frame.timestampMs < 0) return null;
  const observed = observeAbductionPose(frame, side, true, width, height);
  if (observed.tracking.status !== "ready") return null;
  const ratio = Math.min(REFERENCE_WIDTH / width, REFERENCE_HEIGHT / height);
  const w = width * ratio, h = height * ratio;
  const points: Landmark[] = frame.imageLandmarks.flatMap((p) => {
    if (!JOINT_NAMES.has(p.name) || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1 || landmarkConfidence(p) < READY_CONFIDENCE) return [];
    return [{ name: p.name, x: ((REFERENCE_WIDTH - w) / 2 + p.x * w) / REFERENCE_WIDTH,
      y: ((REFERENCE_HEIGHT - h) / 2 + p.y * h) / REFERENCE_HEIGHT, visibility: p.visibility,
      ...(p.presence !== undefined ? { presence: p.presence } : {}) }];
  });
  const sample = { timestampMs: Math.round(frame.timestampMs), landmarks: points, confidence: observed.tracking.confidence };
  if (new Set(points.map((p) => p.name)).size !== points.length || !motionFrameSchema.safeParse(sample).success) return null;
  const angles = assessedSides(side).map((arm) => observed.angles[arm]!);
  return { sample, low: Math.min(...angles), high: Math.max(...angles) };
}

const referenceSchema = z.object({
  id: z.uuid(), exerciseType: z.literal("shoulder_abduction"), affectedSide: z.enum(["left", "right", "bilateral"]),
  frames: z.array(motionFrameSchema.strict()).min(4).max(MAX_REFERENCE_FRAMES),
  durationMs: z.number().int().min(MIN_DURATION_MS).max(MAX_REFERENCE_DURATION_MS),
  createdAt: z.iso.datetime(), schemaVersion: z.literal(contractVersion),
}).strict();

export type ReferenceValidation = { ok: true; motion: ReferenceMotion } | { ok: false; message: string };
const invalid = (message: string): ReferenceValidation => ({ ok: false, message });

/** Validate both transport shape and the observed reference cycle. No IO and no platform imports. */
export function validateReferenceMotion(value: unknown): ReferenceValidation {
  if (!value || typeof value !== "object" || !("frames" in value) || !Array.isArray(value.frames) ||
      value.frames.length > MAX_REFERENCE_FRAMES || value.frames.some((f) => !f || !Array.isArray(f.landmarks) || f.landmarks.length > JOINT_NAMES.size)) {
    return invalid("Reference recording is missing or exceeds the pose-only frame limit.");
  }
  const parsed = referenceSchema.safeParse(value);
  if (!parsed.success) return invalid("Reference recording has invalid fields or an unsupported schema.");
  const motion = parsed.data;
  const frames = motion.frames;
  if (frames[0].timestampMs !== 0 || frames.at(-1)!.timestampMs !== motion.durationMs) {
    return invalid("Reference timestamps must begin at zero and end at the declared duration.");
  }
  let previous = -Infinity, peak = 0, lowestAfterPeak = Infinity, descending = false, moved = false;
  let neutralSince: number | undefined;
  for (const frame of frames) {
    const time = frame.timestampMs;
    if (!Number.isInteger(time) || time <= previous || (previous !== -Infinity && time - previous > MAX_REFERENCE_GAP_MS)) {
      return invalid("Reference recording contains duplicate, non-monotonic or interrupted timestamps.");
    }
    if (new Set(frame.landmarks.map((p) => p.name)).size !== frame.landmarks.length ||
        frame.landmarks.some((p) => !JOINT_NAMES.has(p.name) || p.z !== undefined || landmarkConfidence(p) < READY_CONFIDENCE)) {
      return invalid("Reference recording contains invalid, duplicate or low-confidence skeletal landmarks.");
    }
    const observed = observeAbductionPose({ timestampMs: time, imageLandmarks: frame.landmarks, mirroredForDisplay: false },
      motion.affectedSide, true, REFERENCE_WIDTH, REFERENCE_HEIGHT);
    if (observed.tracking.status !== "ready" || Math.abs(observed.tracking.confidence - frame.confidence) > EPSILON) {
      return invalid("Reference recording is missing reliable required joints or has inconsistent confidence.");
    }
    const angles = assessedSides(motion.affectedSide).map((arm) => observed.angles[arm]!);
    const low = Math.min(...angles), high = Math.max(...angles);
    if (time === 0 && high > NEUTRAL_DEGREES + EPSILON) return invalid("Reference must begin at the starting position.");
    peak = Math.max(peak, low);
    if (high > NEUTRAL_DEGREES + EPSILON) {
      if (neutralSince !== undefined) return invalid("Reference must contain only one complete cycle.");
      moved = true;
    }
    if (moved && peak - low >= 5) { descending = true; lowestAfterPeak = Math.min(lowestAfterPeak, low); }
    if (descending && low - lowestAfterPeak > 10) return invalid("Reference contains a reversal or multiple repetitions.");
    if (moved && high <= NEUTRAL_DEGREES + EPSILON) neutralSince ??= time;
    previous = time;
  }
  if (peak < MIN_EXCURSION_DEGREES - EPSILON || neutralSince === undefined ||
      motion.durationMs - neutralSince < NEUTRAL_HOLD_MS) {
    return invalid("Reference must contain one clear excursion and a brief return to the starting position.");
  }
  return { ok: true, motion };
}

/** Sample a validated motion in the canonical image plane; never invent missing joints. */
export function interpolateReference(motion: ReferenceMotion, timestampMs: number): MotionFrame | null {
  if (!Number.isFinite(timestampMs) || motion.frames.length === 0) return null;
  const t = Math.min(motion.durationMs, Math.max(0, timestampMs));
  const frames = motion.frames;
  let lo = 0, hi = frames.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (frames[mid].timestampMs < t) lo = mid + 1; else hi = mid;
  }
  const next = frames[lo];
  const clone = (frame: MotionFrame) => ({ ...frame, landmarks: frame.landmarks.map((point) => ({ ...point })) });
  if (next.timestampMs === t || lo === 0) return clone(next);
  const prev = frames[lo - 1], gap = next.timestampMs - prev.timestampMs;
  if (gap <= 0 || gap > MAX_REFERENCE_GAP_MS) return null;
  const alpha = (t - prev.timestampMs) / gap;
  const nextPoints = new Map(next.landmarks.map((p) => [p.name, p]));
  const landmarks = prev.landmarks.flatMap((p): Landmark[] => {
    const q = nextPoints.get(p.name);
    if (!q || Math.min(landmarkConfidence(p), landmarkConfidence(q)) < READY_CONFIDENCE) return [];
    return [{ name: p.name, x: p.x + (q.x - p.x) * alpha, y: p.y + (q.y - p.y) * alpha,
      visibility: Math.min(p.visibility, q.visibility),
      ...(p.presence !== undefined || q.presence !== undefined ? { presence: Math.min(p.presence ?? 1, q.presence ?? 1) } : {}) }];
  });
  return { timestampMs: t, landmarks, confidence: Math.min(prev.confidence, next.confidence) };
}
