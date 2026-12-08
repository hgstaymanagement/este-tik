"use server";
import { revalidatePath } from "next/cache";
import { ALLOWED_FILES, DOC_FOLDERS, MAX_FILE } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "estate-tik-files";
const SCOPES = {
  property: { table: "properties", col: "property_id", page: (id: string) => `/properties/${id}` },
  deal: { table: "deals", col: "deal_id", page: (id: string) => `/deals/${id}` },
} as const;
type Scope = keyof typeof SCOPES;

/** Called after the browser uploaded straight to private storage (avoids hosting body-size limits). */
export async function registerDocument(scope: Scope, ownerId: string, f: { path: string; name: string; type: string; size: number }) {
  const cfg = SCOPES[scope];
  if (!cfg) return { error: "Unknown record type." };
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { error: "You are signed out." };
  const prefix = `${user.id}/${DOC_FOLDERS[scope]}/${ownerId}/`;
  if (!f.path.startsWith(prefix) || f.path.includes("..") || !ALLOWED_FILES.includes(f.type) || f.size > MAX_FILE) return { error: `${f.name}: file rejected.` };
  const { data: owner } = await sb.from(cfg.table).select("id").eq("id", ownerId).maybeSingle();
  if (!owner) return { error: "Record not found." };
  const { error } = await sb.from("documents").insert({ storage_path: f.path, file_name: f.name.slice(0, 200), mime_type: f.type, size_bytes: f.size, [cfg.col]: ownerId });
  if (error) {
    await sb.storage.from(BUCKET).remove([f.path]);
    return { error: `${f.name}: could not be recorded.` };
  }
  revalidatePath(cfg.page(ownerId));
  return {};
}

export async function deleteDocument(scope: Scope, ownerId: string, docId: string) {
  const cfg = SCOPES[scope];
  if (!cfg) return;
  const sb = await createClient();
  const { data: doc } = await sb.from("documents").select("storage_path").eq("id", docId).eq(cfg.col, ownerId).maybeSingle();
  if (!doc) return;
  await sb.storage.from(BUCKET).remove([doc.storage_path]);
  await sb.from("documents").delete().eq("id", docId);
  revalidatePath(cfg.page(ownerId));
}
