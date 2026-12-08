"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { readForm } from "@/lib/validations/common";
import { activitySchema } from "@/lib/validations/followup";

export type ActState = { error?: string; values?: Record<string, string | string[]> } | undefined;

export async function saveActivity(contactId: string, _: ActState, fd: FormData): Promise<ActState> {
  const values = readForm(fd);
  const parsed = activitySchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const sb = await createClient();
  const { error } = await sb.from("activities").insert({ ...parsed.data, contact_id: contactId });
  if (error) return { error: "The entry could not be saved. Please try again.", values };
  revalidatePath(`/contacts/${contactId}`);
  revalidatePath("/dashboard");
  const back = parsed.data.deal_id ? `/deals/${parsed.data.deal_id}` : `/contacts/${contactId}`;
  redirect(back);
}

export async function chooseContact(fd: FormData) {
  const id = z.uuid().safeParse(fd.get("contact_id"));
  if (id.success) redirect(`/contacts/${id.data}/log`);
}
