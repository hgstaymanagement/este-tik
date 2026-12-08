"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ACTIVITY_CHANNELS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { readForm } from "@/lib/validations/common";
import { followUpSchema, rescheduleSchema } from "@/lib/validations/followup";

export type FuState = { error?: string; values?: Record<string, string | string[]> } | undefined;
const refresh = () => {
  revalidatePath("/follow-ups", "layout");
  revalidatePath("/contacts", "layout");
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
};
const safeReturn = (v: FormDataEntryValue | null) => (typeof v === "string" && v.startsWith("/") && !v.startsWith("//") ? v : "/follow-ups");

export async function saveFollowUp(id: string | null, _: FuState, fd: FormData): Promise<FuState> {
  const values = readForm(fd);
  const parsed = followUpSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const sb = await createClient();
  const { error } = id
    ? await sb.from("follow_ups").update(parsed.data).eq("id", id)
    : await sb.from("follow_ups").insert(parsed.data);
  if (error) return { error: "The follow-up could not be saved. Please try again.", values };
  refresh();
  redirect(safeReturn(fd.get("return")));
}

/** Completing never touches the contact's own status. It offers the next follow-up instead. */
export async function completeFollowUp(id: string, fd: FormData) {
  const sb = await createClient();
  const { data: f } = await sb.from("follow_ups").select("contact_id,property_id,requirement_id,method,title").eq("id", id).eq("status", "pending").maybeSingle();
  if (!f) return;
  await sb.from("follow_ups").update({ status: "completed", completed_at: new Date().toISOString() }).eq("id", id);
  await sb.from("notifications").update({ status: "read" }).eq("follow_up_id", id).eq("channel", "in_app").eq("status", "sent");
  const outcome = String(fd.get("outcome") ?? "").trim().slice(0, 5000);
  if (outcome) {
    const channel = (ACTIVITY_CHANNELS as readonly string[]).includes(f.method) ? f.method : "Other";
    await sb.from("activities").insert({ contact_id: f.contact_id, channel, direction: "outgoing", summary: outcome, property_id: f.property_id, requirement_id: f.requirement_id });
  }
  refresh();
  const q = new URLSearchParams({ contact: f.contact_id, after: "1" });
  if (f.property_id) q.set("property", f.property_id);
  if (f.requirement_id) q.set("requirement", f.requirement_id);
  redirect(`/follow-ups/new?${q}`);
}

export async function rescheduleFollowUp(id: string, fd: FormData) {
  const parsed = rescheduleSchema.safeParse({ due_date: fd.get("due_date"), due_time: fd.get("due_time") });
  if (!parsed.success) return;
  const sb = await createClient();
  const { data: f } = await sb.from("follow_ups").select("rescheduled_count").eq("id", id).eq("status", "pending").maybeSingle();
  if (!f) return;
  await sb.from("follow_ups").update({ due_at: parsed.data, rescheduled_count: f.rescheduled_count + 1 }).eq("id", id);
  refresh();
}

export async function cancelFollowUp(id: string) {
  const sb = await createClient();
  await sb.from("follow_ups").update({ status: "cancelled" }).eq("id", id).eq("status", "pending");
  await sb.from("notifications").update({ status: "read" }).eq("follow_up_id", id).eq("channel", "in_app").eq("status", "sent");
  refresh();
  redirect("/follow-ups");
}
