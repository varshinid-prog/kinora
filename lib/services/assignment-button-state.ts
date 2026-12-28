export type AssignmentButtonState =
  | { disabled: true; busy: false; reason: "patient" | "reference" }
  | { disabled: true; busy: true; reason: "pending" }
  | { disabled: false; busy: false; reason: "ready" };

export function assignmentButtonState(input: { pending: boolean; patientCount: number; hasReference: boolean }): AssignmentButtonState {
  if (input.pending) return { disabled: true, busy: true, reason: "pending" };
  if (input.patientCount < 1) return { disabled: true, busy: false, reason: "patient" };
  if (!input.hasReference) return { disabled: true, busy: false, reason: "reference" };
  return { disabled: false, busy: false, reason: "ready" };
}
