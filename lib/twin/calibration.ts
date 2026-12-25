import { contractVersion, type BodyProportions, type DigitalTwinProfile, type PoseFrame } from "@/types/contracts";
import { indexLandmarks, landmarkConfidence } from "@/lib/pose/landmarks";

export const CALIBRATION_MIN_FRAMES = 20;
export const CALIBRATION_MIN_DURATION_MS = 1_200;
export const CALIBRATION_SAMPLE_INTERVAL_MS = 80;
export const CALIBRATION_CONFIDENCE = 0.75;
const MAX_RELATIVE_VARIATION = 0.18;

export type CalibrationProgress =
  | { status: "collecting"; accepted: number; required: number; message: string }
  | { status: "ready"; profile: DigitalTwinProfile; message: string }
  | { status: "rejected"; accepted: number; required: number; message: string };

type Ratios = Omit<BodyProportions, "sampleCount">;

function distance(a: { x: number; y: number }, b: { x: number; y: number }, width: number, height: number): number {
  return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
}

function median(values: readonly number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  const middle = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
}

function measure(frame: PoseFrame, width: number, height: number): Ratios | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 120 || height < 120) return null;
  const points = indexLandmarks(frame.imageLandmarks);
  const names = ["left_shoulder", "right_shoulder", "left_hip", "right_hip", "left_elbow", "right_elbow", "left_wrist", "right_wrist"];
  const joints = new Map(names.map((name) => [name, points.get(name)]));
  if ([...joints.values()].some((point) => landmarkConfidence(point) < CALIBRATION_CONFIDENCE)) return null;
  const p = (name: string) => joints.get(name)!;
  const shoulderMid = { x: (p("left_shoulder").x + p("right_shoulder").x) / 2, y: (p("left_shoulder").y + p("right_shoulder").y) / 2 };
  const hipMid = { x: (p("left_hip").x + p("right_hip").x) / 2, y: (p("left_hip").y + p("right_hip").y) / 2 };
  const torso = distance(shoulderMid, hipMid, width, height);
  const shoulderWidth = distance(p("left_shoulder"), p("right_shoulder"), width, height);
  const hipWidth = distance(p("left_hip"), p("right_hip"), width, height);
  const upper = [distance(p("left_shoulder"), p("left_elbow"), width, height), distance(p("right_shoulder"), p("right_elbow"), width, height)];
  const forearm = [distance(p("left_elbow"), p("left_wrist"), width, height), distance(p("right_elbow"), p("right_wrist"), width, height)];
  const avgUpper = (upper[0] + upper[1]) / 2;
  const avgForearm = (forearm[0] + forearm[1]) / 2;
  const unit = torso + avgUpper + avgForearm;
  const torsoDownX = ((hipMid.x - shoulderMid.x) * width) / torso;
  const torsoDownY = ((hipMid.y - shoulderMid.y) * height) / torso;
  const neutralArms = (["left", "right"] as const).every((side) => {
    const shoulder = p(`${side}_shoulder`), elbow = p(`${side}_elbow`);
    const armX = (elbow.x - shoulder.x) * width / upper[side === "left" ? 0 : 1];
    const armY = (elbow.y - shoulder.y) * height / upper[side === "left" ? 0 : 1];
    return (torsoDownX * armX + torsoDownY * armY) >= Math.cos(35 * Math.PI / 180);
  });
  const shoulderTilt = Math.abs(Math.atan2((p("right_shoulder").y - p("left_shoulder").y) * height,
    (p("right_shoulder").x - p("left_shoulder").x) * width));
  const hipTilt = Math.abs(Math.atan2((p("right_hip").y - p("left_hip").y) * height,
    (p("right_hip").x - p("left_hip").x) * width));
  if (![torso, shoulderWidth, hipWidth, ...upper, ...forearm, unit].every(Number.isFinite)
    || torso < 35 || upper.some((n) => n < 20) || forearm.some((n) => n < 20)
    || !neutralArms || shoulderWidth / torso < 0.5 || shoulderWidth / torso > 2.1 || hipWidth / shoulderWidth < 0.35
    || shoulderTilt > 0.34 || hipTilt > 0.4) return null;
  return {
    shoulderWidthRatio: shoulderWidth / unit,
    torsoLengthRatio: torso / unit,
    upperArmLengthRatio: avgUpper / unit,
    forearmLengthRatio: avgForearm / unit,
  };
}

export function estimateBodyProportions(samples: readonly Ratios[]): { ok: true; proportions: BodyProportions } | { ok: false; message: string } {
  if (samples.length < CALIBRATION_MIN_FRAMES) return { ok: false, message: "Keep the full upper body in view for more reliable samples." };
  const keys: (keyof Ratios)[] = ["shoulderWidthRatio", "torsoLengthRatio", "upperArmLengthRatio", "forearmLengthRatio"];
  const values = Object.fromEntries(keys.map((key) => [key, median(samples.map((sample) => sample[key]))])) as Ratios;
  const unstable = keys.some((key) => {
    const center = values[key];
    const deviation = median(samples.map((sample) => Math.abs(sample[key] - center)));
    return center <= 0 || deviation / center > MAX_RELATIVE_VARIATION;
  });
  if (unstable) return { ok: false, message: "Your pose shifted too much to estimate stable proportions. Reposition and retry." };
  if (keys.some((key) => !Number.isFinite(values[key]) || values[key] <= 0 || values[key] > 2)) {
    return { ok: false, message: "The observed proportions were outside the supported range. Reposition and retry." };
  }
  return { ok: true, proportions: { ...values, sampleCount: samples.length } };
}

/** Collects repeated, high-confidence front-view neutral frames; it never stores pixels or absolute dimensions. */
export class ProportionCalibrator {
  private samples: Ratios[] = [];
  private firstAt: number | null = null;
  private lastAt = -Infinity;

  constructor(private readonly patientId: string, private readonly now: () => string = () => new Date().toISOString()) {}

  add(frame: PoseFrame | null, width: number, height: number): CalibrationProgress {
    if (!frame || !Number.isFinite(frame.timestampMs) || frame.timestampMs < 0) {
      return { status: "rejected", accepted: this.samples.length, required: CALIBRATION_MIN_FRAMES, message: "Tracking paused. Keep your shoulders, hips, elbows and wrists in view." };
    }
    if (frame.timestampMs - this.lastAt < CALIBRATION_SAMPLE_INTERVAL_MS) return this.progress();
    const ratios = measure(frame, width, height);
    if (!ratios) return { status: "rejected", accepted: this.samples.length, required: CALIBRATION_MIN_FRAMES, message: "Calibration needs a steady, front-facing pose with both arms relaxed and all upper-body joints visible." };
    this.firstAt ??= frame.timestampMs;
    this.lastAt = frame.timestampMs;
    this.samples.push(ratios);
    return this.progress();
  }

  result(): { ok: true; profile: DigitalTwinProfile } | { ok: false; message: string } {
    if (!this.patientId) return { ok: false, message: "The patient profile could not be verified." };
    if (this.samples.length < CALIBRATION_MIN_FRAMES || this.firstAt === null || this.lastAt - this.firstAt < CALIBRATION_MIN_DURATION_MS) {
      return { ok: false, message: "Hold the guided neutral position until enough stable samples are collected." };
    }
    const estimate = estimateBodyProportions(this.samples);
    if (!estimate.ok) return estimate;
    return { ok: true, profile: { patientId: this.patientId, proportions: estimate.proportions, calibratedAt: this.now(), schemaVersion: contractVersion } };
  }

  reset(): void { this.samples = []; this.firstAt = null; this.lastAt = -Infinity; }

  private progress(): CalibrationProgress {
    const ready = this.samples.length >= CALIBRATION_MIN_FRAMES && this.firstAt !== null && this.lastAt - this.firstAt >= CALIBRATION_MIN_DURATION_MS;
    return ready ? { status: "collecting", accepted: this.samples.length, required: CALIBRATION_MIN_FRAMES, message: "Stable pose recorded. Review and save the profile." }
      : { status: "collecting", accepted: this.samples.length, required: CALIBRATION_MIN_FRAMES, message: `Hold still while Kinora records pose-only samples (${this.samples.length}/${CALIBRATION_MIN_FRAMES}).` };
  }
}
