import { formatManila } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Export your data" };
const FILES: [string, string, string][] = [
  ["contacts", "Contacts", "Names, roles, statuses and contact channels"],
  ["properties", "Properties", "Listings, prices, locations and owners"],
  ["requirements", "Requirements", "What each buyer or tenant is looking for"],
  ["follow-ups", "Follow-ups", "Every scheduled, completed and cancelled follow-up"],
  ["deals", "Deals", "Pipelines, stages, amounts and commissions"],
];

export default async function ExportPage() {
  const sb = await createClient();
  const { data: events } = await sb.from("audit_events").select("id,action,detail,created_at").order("created_at", { ascending: false }).limit(10);
  return (
    <div className="page">
      <div className="pagehead"><h1>Export your data</h1></div>
      <p className="sub" style={{ margin: 0 }}>Your data belongs to you. CSV files open in Excel and Google Sheets. Exports contain personal information, so store them securely and delete copies you no longer need.</p>
      <section className="tile" aria-labelledby="h-csv">
        <h2 id="h-csv">CSV files</h2>
        {FILES.map(([slug, name, about]) => (
          <div className="row" key={slug}>
            <div><b>{name}</b><span className="meta">{about}</span></div>
            <a className="btn quiet small" style={{ minHeight: 40 }} href={`/export/${slug}`} download aria-label={`Download ${name} as CSV`}>Download</a>
          </div>
        ))}
      </section>
      <section className="tile" aria-labelledby="h-bk">
        <h2 id="h-bk">Full backup</h2>
        <p className="sub" style={{ marginTop: 0 }}>Every record in one JSON file, in the order needed to restore it. It does not include photos and documents; the backup guide explains how to copy those.</p>
        <a className="btn" href="/export/backup" download>Download full backup</a>
      </section>
      <section className="tile" aria-labelledby="h-au">
        <h2 id="h-au">Recent export activity</h2>
        {(events ?? []).map((e) => <div className="row" key={e.id}><span>{e.action.replace("export_", "").replace("_", " ")} · {e.detail}</span><span className="meta">{formatManila(e.created_at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span></div>)}
        {!events?.length && <p className="empty">No exports yet.</p>}
      </section>
    </div>
  );
}
