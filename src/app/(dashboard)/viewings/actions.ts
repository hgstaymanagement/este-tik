"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { readForm } from "@/lib/validations/common";
import { viewingSchema } from "@/lib/validations/viewing";

export type ViewingState = { error?: string; values?: Record<string, string | string[]> } | undefined;
const refresh = () => {
  revalidatePath("/viewings");
  revalidatePath("/dashboard");
  revalidatePath("/deals", "layout");
  revalidatePath("/contacts", "layout");
};

export async function saveViewing(_: ViewingState, fd: FormData): Promise<ViewingState> {
  const values = readForm(fd);
  const parsed = viewingSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const sb = await createClient();
  const { error } = await sb.from("viewings").insert(parsed.data);
  if (error) return { error: "The viewing could not be saved. Please try again.", values };
  refresh();
  redirect("/viewings");
}

/** Completing records the visit in the contact's history and offers the next follow-up. */
export async function completeViewing(id: string, fd: FormData) {
  const sb = await createClient();
  const { data: v } = await sb.from("viewings").select("contact_id,property_id,requirement_id,deal_id,properties(title)").eq("id", id).eq("status", "scheduled").maybeSingle<{
    contact_id: string; property_id: string; requirement_id: string | null; deal_id: string | null; properties: { title: string } }>();
  if (!v) return;
  const feedback = String(fd.get("feedback") ?? "").trim().slice(0, 5000) || null;
  await sb.from("viewings").update({ status: "completed", feedback, completed_at: new Date().toISOString() }).eq("id", id);
  await sb.from("activities").insert({
    contact_id: v.contact_id, channel: "In-person meeting", direction: "outgoing", summary: `Property viewing: ${v.properties.title}`,
    feedback, property_id: v.property_id, requirement_id: v.requirement_id, deal_id: v.deal_id,
  });
  refresh();
  const q = new URLSearchParams({ contact: v.contact_id, property: v.property_id, after: "1", title: "Follow up after viewing" });
  redirect(`/follow-ups/new?${q}`);
}

export async function setViewingStatus(id: string, status: "cancelled" | "no_show") {
  const sb = await createClient();
  await sb.from("viewings").update({ status }).eq("id", id).eq("status", "scheduled");
  refresh();
}
