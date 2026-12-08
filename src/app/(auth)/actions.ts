"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { emailSchema, newPasswordSchema, signInSchema } from "@/lib/validations/auth";

export type FormState = { error?: string; message?: string } | undefined;

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    switch (error.code) {
      case "invalid_credentials":
        return { error: "That email and password do not match." };
      case "email_not_confirmed":
        return { error: "This email is not confirmed yet. Confirm it in Supabase, Authentication, Users." };
      case "email_provider_disabled":
        return { error: "Email sign-in is switched off in Supabase. Enable the Email provider under Authentication, Sign In / Providers." };
      default:
        return { error: `Sign-in failed (${error.code ?? error.status ?? "unknown"}). Check your Supabase URL and key in .env.local.` };
    }
  }
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestReset(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse({ email: fd.get("email") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${site}/auth/callback?next=/update-password`,
  });
  // Same answer whether or not the address exists.
  return { message: "If that email has an account, a reset link is on its way." };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse({ password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "The password could not be changed. Request a new reset link." };
  redirect("/dashboard");
}
