import type { PoseFrame } from "@/types/contracts";

export interface PoseEstimator {
  detect(video: HTMLVideoElement, timestampMs: number): PoseFrame;
  close(): void;
}
