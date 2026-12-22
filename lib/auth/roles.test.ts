import { describe, expect, it } from "vitest";
import { canAccessDashboard, dashboardPathForRole, isUserRole, roleForDashboardPath } from "./roles";

describe("platform role routing", () => {
  it("accepts only the two trusted profile roles", () => {
    expect(isUserRole("therapist")).toBe(true);
    expect(isUserRole("patient")).toBe(true);
    expect(isUserRole("admin")).toBe(false);
    expect(isUserRole(null)).toBe(false);
  });

  it("maps verified roles to their own workspaces", () => {
    expect(dashboardPathForRole("therapist")).toBe("/therapist");
    expect(dashboardPathForRole("patient")).toBe("/patient");
    expect(canAccessDashboard("therapist", "/therapist/patients")).toBe(true);
    expect(canAccessDashboard("therapist", "/patient")).toBe(false);
    expect(canAccessDashboard("patient", "/therapist")).toBe(false);
    expect(roleForDashboardPath("/patient/sessions")).toBe("patient");
    expect(roleForDashboardPath("/login")).toBeNull();
  });
});
