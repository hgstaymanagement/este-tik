import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Passwords have at least 8 characters."),
});
export const emailSchema = signInSchema.pick({ email: true });
export const newPasswordSchema = z.object({
  password: z.string().min(8, "Use at least 8 characters."),
});
