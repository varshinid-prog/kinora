import { z } from "zod";

export const signInCredentialsSchema = z.object({
  email: z.email().trim().max(254),
  password: z.string().min(1).max(128),
});

export type SignInCredentials = z.infer<typeof signInCredentialsSchema>;
