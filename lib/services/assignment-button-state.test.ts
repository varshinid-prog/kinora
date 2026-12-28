import { describe, expect, it } from "vitest";
import { assignmentButtonState } from "@/lib/services/assignment-button-state";

describe("new assignment submit state", () => {
  it("explains disabled pre-submit states without marking them busy", () => {
    expect(assignmentButtonState({ pending: false, patientCount: 1, hasReference: false })).toEqual({ disabled: true, busy: false, reason: "reference" });
    expect(assignmentButtonState({ pending: false, patientCount: 0, hasReference: true })).toEqual({ disabled: true, busy: false, reason: "patient" });
  });

  it("marks only an actual pending server action as busy", () => {
    expect(assignmentButtonState({ pending: true, patientCount: 1, hasReference: true })).toEqual({ disabled: true, busy: true, reason: "pending" });
    expect(assignmentButtonState({ pending: false, patientCount: 1, hasReference: true })).toEqual({ disabled: false, busy: false, reason: "ready" });
  });
});
