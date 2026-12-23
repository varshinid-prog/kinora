import { contractVersion, type AffectedSide, type MotionFrame, type PoseFrame, type ReferenceMotion } from "@/types/contracts";
import { MAX_REFERENCE_DURATION_MS, MAX_REFERENCE_FRAMES, MAX_REFERENCE_GAP_MS, MIN_EXCURSION_DEGREES,
  NEUTRAL_DEGREES, NEUTRAL_HOLD_MS, SAMPLE_INTERVAL_MS, referenceSample, supportedReferenceSide, validateReferenceMotion } from "./reference";

export type CaptureStage = "waiting" | "armed" | "capturing" | "complete";
export interface CaptureSnapshot {
  stage: CaptureStage;
  message: string;
  confidence: number | null;
  samples: number;
  durationMs: number;
  motion?: ReferenceMotion;
}

const EPSILON = 1e-6;

/** Records one front-view abduction cycle; no prescription or clinical evaluation is inferred. */
export class ReferenceRecorder {
  private state: CaptureSnapshot = { stage: "waiting", message: "Return to the starting position and hold briefly.", confidence: null, samples: 0, durationMs: 0 };
  private frames: MotionFrame[] = [];
  private neutralSince: number | undefined;
  private lastTime: number | undefined;
  private returnedSince: number | undefined;
  private peak = 0;
  private restartMessage: string | undefined;

  constructor(private readonly side: AffectedSide, private readonly id: string, private readonly createdAt: string) {
    if (!supportedReferenceSide(side)) throw new Error("Unsupported anatomical side.");
  }
  get current(): CaptureSnapshot { return this.state; }

  interrupt(message = "Tracking interrupted. The unfinished recording was discarded. Return to the starting position."): CaptureSnapshot {
    if (this.state.stage === "complete") return this.state;
    this.frames = [];
    this.neutralSince = this.lastTime = this.returnedSince = undefined;
    this.peak = 0;
    this.restartMessage = message;
    return this.state = { stage: "waiting", message, confidence: null, samples: 0, durationMs: 0 };
  }

  push(frame: PoseFrame, width: number, height: number): CaptureSnapshot {
    if (this.state.stage === "complete") return this.state;
    const observed = referenceSample(frame, this.side, width, height);
    if (!observed) return this.interrupt("Tracking limited. Keep your shoulders, hips, assessed elbow and wrist visible; start again from neutral.");
    const { sample, low, high } = observed;
    const time = sample.timestampMs;
    if (this.lastTime !== undefined && time <= this.lastTime) return this.state;
    if (this.lastTime !== undefined && time - this.lastTime > MAX_REFERENCE_GAP_MS) {
      this.interrupt("Camera or inference frames interrupted. Start again from the starting position.");
    }
    this.lastTime = time;
    const neutral = high <= NEUTRAL_DEGREES + EPSILON;
    const publish = (stage: CaptureStage, message: string, motion?: ReferenceMotion) => this.state = {
      stage, message, confidence: sample.confidence, samples: this.frames.length,
      durationMs: this.frames.length ? time - this.frames[0].timestampMs : 0, ...(motion ? { motion } : {}),
    };
    if (this.state.stage === "waiting") {
      if (!neutral) {
        this.neutralSince = undefined;
        return publish("waiting", this.restartMessage ?? "Return to the starting position and hold briefly.");
      }
      this.neutralSince ??= time;
      if (time - this.neutralSince < NEUTRAL_HOLD_MS) return publish("waiting", this.restartMessage ?? "Hold the starting position briefly.");
      this.frames = [sample];
      this.restartMessage = undefined;
      return publish("armed", "Starting position detected. Demonstrate one complete repetition.");
    }
    if (this.state.stage === "armed" && neutral) {
      this.frames = [sample]; // Do not record an arbitrarily long neutral wait.
      return publish("armed", "Starting position detected. Demonstrate one complete repetition.");
    }
    if (time - this.frames[0].timestampMs > MAX_REFERENCE_DURATION_MS) return this.interrupt("Recording exceeded 20 seconds. Capture one shorter repetition.");
    this.peak = Math.max(this.peak, low);
    if (time - this.frames.at(-1)!.timestampMs >= SAMPLE_INTERVAL_MS) this.frames.push(sample);
    if (this.frames.length > MAX_REFERENCE_FRAMES) return this.interrupt("Too many frames. Capture one shorter repetition.");
    if (neutral) this.returnedSince ??= time; else this.returnedSince = undefined;
    if (this.returnedSince !== undefined && time - this.returnedSince >= NEUTRAL_HOLD_MS + SAMPLE_INTERVAL_MS) {
      if (this.peak < MIN_EXCURSION_DEGREES - EPSILON) return this.interrupt("Incomplete movement discarded. Return to the starting position and try again.");
      // Preserve the final observed sample even if the sampling cadence would skip it.
      if (this.frames.at(-1)!.timestampMs !== time) this.frames.push(sample);
      const start = this.frames[0].timestampMs;
      const motion: ReferenceMotion = {
        id: this.id, createdAt: this.createdAt, exerciseType: "shoulder_abduction", affectedSide: this.side,
        schemaVersion: contractVersion, durationMs: time - start,
        frames: this.frames.map((f) => ({ ...f, timestampMs: f.timestampMs - start })),
      };
      const result = validateReferenceMotion(motion);
      if (!result.ok) return this.interrupt(result.message + " Please try again.");
      return publish("complete", "Reference captured. Review the skeletal playback before accepting.", result.motion);
    }
    return publish("capturing", this.peak >= MIN_EXCURSION_DEGREES ? "Return to the starting position to finish capture." : "Capturing the demonstration.");
  }
}
