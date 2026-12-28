export type PatientExerciseMode = "learn" | "practice" | "assessed";

export function modePersistsSession(mode: PatientExerciseMode): boolean {
  return mode === "assessed";
}

export function practiceCompletionMessage(repetitions: number): string {
  const count = Math.max(0, Math.floor(repetitions));
  return `Practice ended. ${count} ${count === 1 ? "repetition was" : "repetitions were"} observed locally; nothing was added to your progress.`;
}

export function practiceResultForMode<T>(result: T | null, mode: PatientExerciseMode): T | null {
  return mode === "practice" ? result : null;
}

export type PracticeDisplayMode = "side-by-side" | "overlay";

export function practiceShowsPhaseTarget(mode: PracticeDisplayMode): boolean {
  return mode === "overlay";
}
