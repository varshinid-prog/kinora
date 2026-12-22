import type { UserRole } from "@/types/contracts";

export const userRoles = ["therapist", "patient"] as const satisfies readonly UserRole[];

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && userRoles.some((role) => role === value);
}

export function dashboardPathForRole(role: UserRole): `/${UserRole}` {
  return `/${role}`;
}

export function roleForDashboardPath(pathname: string): UserRole | null {
  if (pathname === "/therapist" || pathname.startsWith("/therapist/")) return "therapist";
  if (pathname === "/patient" || pathname.startsWith("/patient/")) return "patient";
  return null;
}

export function canAccessDashboard(role: UserRole, pathname: string): boolean {
  const requiredRole = roleForDashboardPath(pathname);
  return requiredRole === null || requiredRole === role;
}
