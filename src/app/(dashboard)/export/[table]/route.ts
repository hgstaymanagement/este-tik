import { NextResponse, type NextRequest } from "next/server";
import { BACKUP_TABLES, EXPORTS, ORDER_BY, csvFor } from "@/lib/export-defs";
import { manilaToday } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

type SB = Awaited<ReturnType<typeof createClient>>;
const PAGE = 1000;

/** Reads every row (the API returns at most 1000 per request). RLS limits this to the signed-in user's own data. */
async function fetchAll(sb: SB, table: string, select: string) {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = sb.from(table).select(select);
    for (const c of ORDER_BY[table] ?? ["id"]) q = q.order(c);
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) throw new Error("read failed");
    rows.push(...((data ?? []) as unknown as Record<string, unknown>[]));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
}
const download = (body: string, type: string, name: string) =>
  new NextResponse(body, { headers: { "Content-Type": `${type}; charset=utf-8`, "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });

export async function GET(_: NextRequest, { params }: { params: Promise<{ table: string }> }) {
  const { table } = await params;
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return new NextResponse("Not signed in", { status: 401 });
  const day = manilaToday();
  try {
    if (table === "backup") {
      const tables: Record<string, unknown[]> = {};
      for (const t of BACKUP_TABLES) tables[t] = await fetchAll(sb, t, "*");
      const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]));
      await sb.from("audit_events").insert({ action: "export_backup", detail: `${Object.values(counts).reduce((a, b) => a + b, 0)} rows` });
      return download(JSON.stringify({ app: "estate-tik", schema_version: 7, exported_at: new Date().toISOString(), user_id: user.id, counts, tables }, null, 1), "application/json", `estate-tik-backup-${day}.json`);
    }
    const def = EXPORTS[table];
    if (!def) return new NextResponse("Unknown export", { status: 404 });
    const rows = await fetchAll(sb, def.file, def.select);
    await sb.from("audit_events").insert({ action: `export_${table}`, detail: `${rows.length} rows` });
    return download(csvFor(def, rows), "text/csv", `estate-tik-${table}-${day}.csv`);
  } catch {
    return new NextResponse("The export could not be created. Please try again.", { status: 500 });
  }
}
