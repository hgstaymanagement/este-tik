"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { readForm } from "@/lib/validations/common";
import { createDealSchema, updateDealSchema } from "@/lib/validations/deal";

export type DealState = { error?: string; values?: Record<string, string | string[]> } | undefined;
const refresh = () => {
  revalidatePath("/deals", "layout");
  revalidatePath("/contacts", "layout");
  revalidatePath("/properties", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
};

export async function createDeal(_: DealState, fd: FormData): Promise<DealState> {
  const values = readForm(fd);
  const parsed = createDealSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const { property_id, ...row } = parsed.data;
  const sb = await createClient();

  // A sale needs a listing that can be sold; a lease needs one that can be leased.
  const { data: prop } = await sb.from("properties").select("transaction_type").eq("id", property_id).maybeSingle();
  if (!prop) return { error: "That property could not be found.", values };
  const ok = row.pipeline === "sales" ? prop.transaction_type !== "For Lease" : prop.transaction_type !== "For Sale";
  if (!ok) return { error: `This property is listed ${prop.transaction_type.toLowerCase()}, so it cannot go in the ${row.pipeline === "sales" ? "sales" : "leasing"} pipeline.`, values };

  const { data: deal, error } = await sb.from("deals").insert(row).select("id").single();
  if (error || !deal) return { error: "The deal could not be created. Please try again.", values };
  const link = await sb.from("deal_properties").insert({ deal_id: deal.id, property_id });
  if (link.error) {
    await sb.from("deals").delete().eq("id", deal.id);
    return { error: "The deal could not be linked to the property. Please try again.", values };
  }
  refresh();
  redirect(`/deals/${deal.id}`);
}

export async function updateDeal(id: string, _: DealState, fd: FormData): Promise<DealState> {
  const values = readForm(fd);
  const parsed = updateDealSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const sb = await createClient();
  const { error } = await sb.from("deals").update(parsed.data).eq("id", id);
  if (error) return { error: "The deal could not be saved. Please try again.", values };
  refresh();
  redirect(`/deals/${id}`);
}

/** One database call changes the stage and records history, so the two cannot drift apart. */
export async function moveStage(id: string, fd: FormData) {
  const stage = z.string().max(60).safeParse(fd.get("stage"));
  if (!stage.success) return;
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  const sb = await createClient();
  await sb.rpc("move_deal_stage", { p_deal_id: id, p_stage: stage.data, p_note: note });
  refresh();
}

export async function setDealArchived(id: string, archive: boolean) {
  const sb = await createClient();
  await sb.from("deals").update({ archived_at: archive ? new Date().toISOString() : null }).eq("id", id);
  refresh();
}
