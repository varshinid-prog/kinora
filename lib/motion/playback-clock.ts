export interface PlaybackClock {
  anchorMs: number;
  offsetMs: number;
  durationMs: number;
  speed: number;
  playing: boolean;
}

export function playbackPosition(clock: PlaybackClock, nowMs: number): number {
  const elapsed = clock.playing ? Math.max(0, nowMs - clock.anchorMs) * clock.speed : 0;
  return Math.min(clock.durationMs, Math.max(0, clock.offsetMs + elapsed));
}

export function setPlaybackPosition(clock: PlaybackClock, positionMs: number, nowMs: number): void {
  clock.offsetMs = Math.min(clock.durationMs, Math.max(0, positionMs));
  clock.anchorMs = nowMs;
}

export function setPlaybackRunning(clock: PlaybackClock, playing: boolean, nowMs: number): void {
  clock.offsetMs = playbackPosition(clock, nowMs);
  clock.anchorMs = nowMs;
  clock.playing = playing && clock.offsetMs < clock.durationMs;
}

export function setPlaybackSpeed(clock: PlaybackClock, speed: number, nowMs: number): number {
  const position = playbackPosition(clock, nowMs);
  clock.offsetMs = position;
  clock.anchorMs = nowMs;
  clock.speed = speed;
  return position;
}
