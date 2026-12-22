import { describe, expect, it } from "vitest";
import { signInCredentialsSchema } from "./credentials";

describe("sign-in credential validation", () => {
  it("accepts a valid email and non-empty password", () => {
    expect(signInCredentialsSchema.safeParse({ email: "therapist@example.test", password: "demo-password" }).success).toBe(true);
  });

  it("rejects malformed emails, empty passwords and oversized values", () => {
    expect(signInCredentialsSchema.safeParse({ email: "not-an-email", password: "demo-password" }).success).toBe(false);
    expect(signInCredentialsSchema.safeParse({ email: "patient@example.test", password: "" }).success).toBe(false);
    expect(signInCredentialsSchema.safeParse({ email: `${"a".repeat(250)}@example.test`, password: "demo-password" }).success).toBe(false);
  });
});
