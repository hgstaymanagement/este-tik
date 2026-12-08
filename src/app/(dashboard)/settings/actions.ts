"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type SettingsState = { error?: string; saved?: boolean } | undefined;
const schema = z.object({
  daily_reminder_time: z.string().regex(/^\d{2}:\d{2}$/, "Choose a reminder time."),
  reminder_email: z.string().trim().max(200).transform((v) => v || null).refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email address."),
});

export async function saveSettings(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const parsed = schema.safeParse({ daily_reminder_time: fd.get("daily_reminder_time"), reminder_email: fd.get("reminder_email") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: "You are signed out." };
  const { error } = await sb.from("profiles").update({ ...parsed.data, email_reminders_enabled: fd.get("email_reminders_enabled") === "on" }).eq("id", user.id);
  if (error) return { error: "Settings could not be saved. Please try again." };
  revalidatePath("/settings");
  return { saved: true };
}

/** Queues a real email through the same pipeline as the daily summary, so delivery can be checked end to end. */
export async function queueTestEmail() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return;
  const { data: p } = await sb.from("profiles").select("email,reminder_email").eq("id", user.id).maybeSingle();
  const recipient = p?.reminder_email || p?.email || user.email;
  if (!recipient) return;
  await sb.from("notifications").insert({
    channel: "email", kind: "test", title: "Estate-Tik test email", status: "pending", recipient,
    body: "If you can read this, Estate-Tik can email your daily follow-up summary.", dedupe_key: `test:${Date.now()}`,
  });
  revalidatePath("/notifications");
  redirect("/notifications");
}
