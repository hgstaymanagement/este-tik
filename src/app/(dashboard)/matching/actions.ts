"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MATCH_STATUSES, REQ_STATUSES } from "@/lib/constants";
import { evaluatePair, matchPayload, syncRequirement } from "@/lib/match-service";
import { createClient } from "@/lib/supabase/server";
import { readForm } from "@/lib/validations/common";
import { requirementSchema } from "@/lib/validations/requirement";

export type ReqState = { error?: string; values?: Record<string, string | string[]> } | undefined;
const refreshAll = () => {
  revalidatePath("/matching", "layout");
  revalidatePath("/properties", "layout");
  revalidatePath("/contacts", "layout");
  revalidatePath("/dashboard");
};

export async function saveRequirement(id: string | null, _: ReqState, fd: FormData): Promise<ReqState> {
  const values = readForm(fd, ["required_features", "preferred_features"]);
  const parsed = requirementSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const { locations, ...row } = parsed.data;
  const sb = await createClient();
  let reqId = id;
  if (id) {
    const { error } = await sb.from("requirements").update(row).eq("id", id);
    if (error) return { error: "The requirement could not be saved. Please try again.", values };
  } else {
    const { data, error } = await sb.from("requirements").insert(row).select("id").single();
    if (error || !data) return { error: "The requirement could not be saved. Please try again.", values };
    reqId = data.id;
  }
  await sb.from("requirement_locations").delete().eq("requirement_id", reqId);
  if (locations.length) await sb.from("requirement_locations").insert(locations.map((location) => ({ requirement_id: reqId, location })));
  await syncRequirement(sb, reqId!); // fresh suggestions straight away
  refreshAll();
  redirect(`/matching/${reqId}`);
}

export async function setRequirementStatus(id: string, fd: FormData) {
  const status = z.enum(REQ_STATUSES).safeParse(fd.get("status"));
  if (!status.success) return;
  const sb = await createClient();
  await sb.from("requirements").update({ status: status.data }).eq("id", id);
  await syncRequirement(sb, id);
  refreshAll();
}

export async function setMatchStatus(matchId: string, status: string) {
  const parsed = z.enum(MATCH_STATUSES).safeParse(status);
  if (!parsed.success) return;
  const sb = await createClient();
  // "sent" only records that the agent shared the details. Nothing is ever sent automatically.
  await sb.from("property_matches").update({ status: parsed.data, sent_at: parsed.data === "sent" ? new Date().toISOString() : null }).eq("id", matchId);
  refreshAll();
}

export async function addManualMatch(requirementId: string, fd: FormData) {
  const pid = z.uuid().safeParse(fd.get("property_id"));
  if (!pid.success) return;
  const sb = await createClient();
  const res = await evaluatePair(sb, requirementId, pid.data);
  if (!res) return;
  const { data: ex } = await sb.from("property_matches").select("id").eq("requirement_id", requirementId).eq("property_id", pid.data).maybeSingle();
  if (ex) await sb.from("property_matches").update({ status: "accepted", ...matchPayload(res) }).eq("id", ex.id);
  else await sb.from("property_matches").insert({ requirement_id: requirementId, property_id: pid.data, source: "manual", status: "accepted", ...matchPayload(res) });
  refreshAll();
}

export async function recomputeAll() {
  const sb = await createClient();
  const { data } = await sb.from("requirements").select("id");
  for (const r of data ?? []) await syncRequirement(sb, r.id);
  refreshAll();
}
