import { describe, expect, it } from "vitest";
import { modePersistsSession } from "@/lib/patient/exercise-mode";

describe("patient exercise persistence boundary", () => {
  it("keeps Learn and Practice out of the persisted assessed-session workflow", () => {
    expect(modePersistsSession("learn")).toBe(false);
    expect(modePersistsSession("practice")).toBe(false);
    expect(modePersistsSession("assessed")).toBe(true);
  });
});
