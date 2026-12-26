import { describe, expect, it } from "vitest";
import { playbackPosition, setPlaybackPosition, setPlaybackRunning, type PlaybackClock } from "@/lib/motion/playback-clock";

function clock(): PlaybackClock { return { anchorMs: 100, offsetMs: 0, durationMs: 3500, speed: 1, playing: false }; }

describe("shared reference/twin playback clock", () => {
  it("gives the original pose and retargeted twin one timestamp", () => {
    const timeline = clock();
    setPlaybackRunning(timeline, true, 100);
    expect(playbackPosition(timeline, 900)).toBe(800);
    expect(playbackPosition(timeline, 900)).toBe(800);
  });

  it("preserves the current playhead across pause, resume and speed changes", () => {
    const timeline = clock();
    setPlaybackRunning(timeline, true, 100);
    setPlaybackRunning(timeline, false, 650);
    expect(playbackPosition(timeline, 900)).toBe(550);
    timeline.speed = 2;
    setPlaybackRunning(timeline, true, 900);
    expect(playbackPosition(timeline, 1150)).toBe(1050);
  });

  it("supports scrubbing without starting playback and clamps to the reference", () => {
    const timeline = clock();
    setPlaybackPosition(timeline, 1800, 500);
    expect(playbackPosition(timeline, 900)).toBe(1800);
    setPlaybackPosition(timeline, 9000, 900);
    expect(playbackPosition(timeline, 1000)).toBe(3500);
    expect(timeline.playing).toBe(false);
  });
});
