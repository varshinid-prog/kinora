import { describe, expect, it } from "vitest";
import { modePersistsSession, practiceCompletionMessage, practiceResultForMode, practiceShowsPhaseTarget } from "@/lib/patient/exercise-mode";

describe("patient exercise persistence boundary", () => {
  it("keeps Learn and Practice out of the persisted assessed-session workflow", () => {
    expect(modePersistsSession("learn")).toBe(false);
    expect(modePersistsSession("practice")).toBe(false);
    expect(modePersistsSession("assessed")).toBe(true);
  });
});

describe("practice completion feedback", () => {
  it("uses singular grammar and states that local practice is not persisted", () => {
    expect(practiceCompletionMessage(1)).toBe("Practice ended. 1 repetition was observed locally; nothing was added to your progress.");
    expect(practiceCompletionMessage(4)).toBe("Practice ended. 4 repetitions were observed locally; nothing was added to your progress.");
  });

  it("clears a previous practice result when changing to Learn or Assessed", () => {
    const prior = { completedRepetitions: 3 };
    expect(practiceResultForMode(prior, "practice")).toBe(prior);
    expect(practiceResultForMode(prior, "learn")).toBeNull();
    expect(practiceResultForMode(prior, "assessed")).toBeNull();
  });

  it("shows the calibrated phase target only in the combined overlay layout", () => {
    expect(practiceShowsPhaseTarget("side-by-side")).toBe(false);
    expect(practiceShowsPhaseTarget("overlay")).toBe(true);
  });
});
