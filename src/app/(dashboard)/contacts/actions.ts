"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { CONTACT_STATUSES } from "@/lib/constants";
import { normalizePhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { readForm } from "@/lib/validations/common";
import { contactSchema } from "@/lib/validations/contact";

export type Dup = { id: string; full_name: string; phone: string | null; email: string | null };
export type ContactState = { error?: string; values?: Record<string, string | string[]>; duplicates?: Dup[] } | undefined;
type SB = Awaited<ReturnType<typeof createClient>>;

async function findDuplicates(sb: SB, phone: string | null, email: string | null, excludeId: string | null) {
  const found = new Map<string, Dup>();
  const run = async (col: string, val: string) => {
    let q = sb.from("contacts").select("id,full_name,phone,email").eq(col, val).limit(5);
    if (excludeId) q = q.neq("id", excludeId);
    (await q).data?.forEach((c: Dup) => found.set(c.id, c));
  };
  const p = normalizePhone(phone);
  if (p) await run("phone_normalized", p);
  if (email) await run("email_normalized", email.toLowerCase());
  return [...found.values()];
}

export async function saveContact(id: string | null, _: ContactState, fd: FormData): Promise<ContactState> {
  const values = readForm(fd, ["roles"]);
  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const { roles, ...row } = parsed.data;
  const sb = await createClient();

  // Warn, never merge silently: the agent decides whether it is really the same person.
  if (fd.get("confirm_duplicate") !== "1") {
    const duplicates = await findDuplicates(sb, row.phone, row.email, id);
    if (duplicates.length) return { duplicates, values };
  }

  const archived_at = row.status === "Archived" ? new Date().toISOString() : null;
  let contactId = id;
  if (id) {
    const { error } = await sb.from("contacts").update({ ...row, archived_at }).eq("id", id);
    if (error) return { error: "The contact could not be saved. Please try again.", values };
  } else {
    const { data, error } = await sb.from("contacts").insert({ ...row, archived_at }).select("id").single();
    if (error || !data) return { error: "The contact could not be saved. Please try again.", values };
    contactId = data.id;
  }
  await sb.from("contact_roles").delete().eq("contact_id", contactId);
  if (roles.length) await sb.from("contact_roles").insert(roles.map((role) => ({ contact_id: contactId, role })));
  revalidatePath("/contacts");
  revalidatePath("/dashboard");
  redirect(`/contacts/${contactId}`);
}

export async function setContactStatus(id: string, fd: FormData) {
  const status = z.enum(CONTACT_STATUSES).safeParse(fd.get("status"));
  if (!status.success) return;
  const sb = await createClient();
  await sb.from("contacts").update({ status: status.data, archived_at: status.data === "Archived" ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath(`/contacts/${id}`);
  revalidatePath("/contacts");
  revalidatePath("/dashboard");
}
