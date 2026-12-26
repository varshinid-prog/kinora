export type PatientExerciseMode = "learn" | "practice" | "assessed";

export function modePersistsSession(mode: PatientExerciseMode): boolean {
  return mode === "assessed";
}
