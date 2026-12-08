#!/usr/bin/env node
// Restores a full backup (the JSON from Export > Full backup) into an EMPTY Estate-Tik project.
//   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<service role key> \
//   RESTORE_EMAIL=you@example.com RESTORE_PASSWORD='a strong password' node scripts/restore-backup.mjs backup.json
// Run it on your own computer. The service-role key bypasses all security, so never put it in the app or share it.
// Prerequisite: the migrations in supabase/migrations are already applied to the target project.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Parents before children. Must match BACKUP_TABLES in src/lib/export-defs.ts (a test enforces this).
const TABLE_ORDER = [
  "contacts", "properties", "contact_roles", "property_owners", "requirements", "requirement_locations", "property_matches", "deals", "deal_properties",
  "deal_stage_history", "follow_ups", "activities", "viewings", "documents", "tags", "contact_tags", "property_tags", "audit_events",
];
const GENERATED = { contacts: ["phone_normalized", "email_normalized"] }; // computed by the database, cannot be inserted
const CHUNK = 500;

const file = process.argv[2];
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESTORE_EMAIL, RESTORE_PASSWORD } = process.env;
if (!file || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... [RESTORE_EMAIL=... RESTORE_PASSWORD=...] node scripts/restore-backup.mjs backup.json");
  process.exit(1);
}
const backup = JSON.parse(readFileSync(file, "utf8"));
if (backup.app !== "estate-tik" || !backup.tables || !backup.user_id) { console.error("This is not an Estate-Tik backup file."); process.exit(1); }

const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// 1. The same user id keeps every record and storage path valid, so create it if the project does not have it yet.
const existing = await sb.auth.admin.getUserById(backup.user_id);
if (!existing.data?.user) {
  if (!RESTORE_EMAIL || !RESTORE_PASSWORD) { console.error("The original user does not exist here. Set RESTORE_EMAIL and RESTORE_PASSWORD so it can be created."); process.exit(1); }
  const made = await sb.auth.admin.createUser({ id: backup.user_id, email: RESTORE_EMAIL, password: RESTORE_PASSWORD, email_confirm: true });
  if (made.error) { console.error("Could not create the user:", made.error.message); process.exit(1); }
  console.log("Created the user with the original id.");
}

// 2. Refuse to restore on top of existing data.
for (const t of TABLE_ORDER) {
  const { count, error } = await sb.from(t).select("*", { count: "exact", head: true }).eq("user_id", backup.user_id);
  if (error) { console.error(`Cannot read ${t}: ${error.message}. Are the migrations applied?`); process.exit(1); }
  if (count) { console.error(`${t} already has ${count} rows. Restore only into an empty project.`); process.exit(1); }
}

// 3. Insert in dependency order.
const report = [];
for (const t of TABLE_ORDER) {
  if (t === "deal_stage_history") {
    // Inserting deals auto-created a "started" history row for each; replace those with the real history.
    await sb.from("deal_stage_history").delete().eq("user_id", backup.user_id);
  }
  const rows = (backup.tables[t] ?? []).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !(GENERATED[t] ?? []).includes(k))));
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { error } = await sb.from(t).insert(rows.slice(i, i + CHUNK));
    if (error) { console.error(`Failed on ${t} (rows ${i}-${i + CHUNK}): ${error.message}`); process.exit(1); }
  }
  const { count } = await sb.from(t).select("*", { count: "exact", head: true }).eq("user_id", backup.user_id);
  report.push([t, rows.length, count]);
}

// 4. Verify counts.
let ok = true;
for (const [t, expected, got] of report) { const same = expected === got; ok &&= same; console.log(`${same ? "ok  " : "FAIL"} ${t}: expected ${expected}, found ${got}`); }
console.log(ok ? "\nAll tables restored." : "\nSome counts differ. Do not rely on this restore.");
console.log("Next: run supabase/restore_post.sql in the SQL editor, then copy the storage files back (see docs/BACKUP_RESTORE.md).");
process.exit(ok ? 0 : 2);
