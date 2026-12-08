"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { registerDocument } from "@/app/(dashboard)/documents/actions";
import { ALLOWED_FILES, DOC_FOLDERS, MAX_FILE } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";

export function FileUploader({ scope, ownerId, userId }: { scope: keyof typeof DOC_FOLDERS; ownerId: string; userId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    if (!files.length) return;
    setBusy(true);
    const errs: string[] = [];
    const sb = createClient();
    for (const f of files) {
      if (!ALLOWED_FILES.includes(f.type)) { errs.push(`${f.name}: use JPG, PNG, WebP or PDF.`); continue; }
      if (f.size > MAX_FILE) { errs.push(`${f.name}: larger than 10 MB.`); continue; }
      const safe = f.name.replace(/[^\w.\-]+/g, "_").slice(-80);
      const path = `${userId}/${DOC_FOLDERS[scope]}/${ownerId}/${crypto.randomUUID()}-${safe}`;
      const { error } = await sb.storage.from("estate-tik-files").upload(path, f, { contentType: f.type });
      if (error) { errs.push(`${f.name}: upload failed.`); continue; }
      const r = await registerDocument(scope, ownerId, { path, name: f.name, type: f.type, size: f.size });
      if (r.error) errs.push(r.error);
    }
    input.value = "";
    setErrors(errs);
    setBusy(false);
    router.refresh();
  }

  return (
    <div>
      <label>Add photos or documents
        <input type="file" multiple accept={ALLOWED_FILES.join(",")} onChange={onChange} disabled={busy} />
      </label>
      {busy && <p className="sub" role="status">Uploading…</p>}
      {errors.map((m) => <p key={m} role="alert" className="notice warn" style={{ marginTop: ".5rem" }}>{m}</p>)}
    </div>
  );
}
