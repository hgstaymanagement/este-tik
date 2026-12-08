import { PIPELINES, PIPELINE_LABEL, isWon, stagesFor } from "@/lib/constants";
import { manilaToday } from "@/lib/dates";
import { php } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const tally = <T,>(rows: T[], key: (r: T) => string | null | undefined) => {
  const m = new Map<string, number>();
  rows.forEach((r) => { const k = key(r) || "Not set"; m.set(k, (m.get(k) ?? 0) + 1); });
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const sum = (rows: { [k: string]: unknown }[], k: string) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);

function Block({ title, rows, empty = "No data yet." }: { title: string; rows: [string, string | number][]; empty?: string }) {
  return (
    <section className="tile" aria-label={title}>
      <h2>{title}</h2>
      {rows.map(([k, v]) => <div className="row" key={k}><span>{k}</span><b>{v}</b></div>)}
      {!rows.length && <p className="empty">{empty}</p>}
    </section>
  );
}

export default async function ReportsPage() {
  const sb = await createClient();
  const iso = new Date().toISOString();
  const year = manilaToday().slice(0, 4);
  const [{ data: contacts }, { data: roles }, { data: props }, { data: reqs }, { data: fus }, { data: matches }, { data: deals }] = await Promise.all([
    sb.from("contacts").select("status,lead_source").is("archived_at", null).limit(5000),
    sb.from("contact_roles").select("role").limit(10000),
    sb.from("properties").select("transaction_type,listing_status").is("archived_at", null).limit(5000),
    sb.from("requirements").select("status,transaction_type").limit(5000),
    sb.from("follow_ups").select("due_at").eq("status", "pending").limit(5000),
    sb.from("property_matches").select("status").limit(10000),
    sb.from("deals").select("pipeline,stage,deal_amount,expected_commission,actual_commission,actual_closing").is("archived_at", null).limit(5000),
  ]);
  const d = deals ?? [];
  const open = d.filter((x) => !/Closed|Move-in/.test(x.stage));
  const won = d.filter((x) => isWon(x.stage));
  const overdue = (fus ?? []).filter((f) => f.due_at < iso).length;

  return (
    <div className="page">
      <div className="pagehead"><h1>Reports</h1></div>
      <p className="sub" style={{ margin: 0 }}>Every figure is calculated live from your records. Archived records are excluded.</p>
      <div className="cols">
        <Block title="Contacts by status" rows={tally(contacts ?? [], (c) => c.status)} />
        <Block title="Contacts by role" rows={tally(roles ?? [], (r) => r.role)} />
        <Block title="Leads by source" rows={tally(contacts ?? [], (c) => c.lead_source)} />
        <Block title="Active listings by type" rows={tally((props ?? []).filter((p) => ["Available", "Reserved", "Under Negotiation"].includes(p.listing_status)), (p) => p.transaction_type)} />
        <Block title="Listings by status" rows={tally(props ?? [], (p) => p.listing_status)} />
        <Block title="Requirements" rows={tally(reqs ?? [], (r) => `${r.status}, ${r.transaction_type === "Buy" ? "buying" : "leasing"}`)} />
        <Block title="Follow-ups" rows={[["Open", fus?.length ?? 0], ["Overdue", overdue]]} />
        <Block title="Property matches" rows={tally(matches ?? [], (m) => m.status)} />
      </div>
      {PIPELINES.map((p) => {
        const mine = d.filter((x) => x.pipeline === p);
        const wonHere = won.filter((x) => x.pipeline === p);
        const thisYear = wonHere.filter((x) => x.actual_closing?.startsWith(year));
        return (
          <section className="tile" key={p} aria-label={`${PIPELINE_LABEL[p]} deals`}>
            <h2>{PIPELINE_LABEL[p]} deals</h2>
            <div className="cols">
              <div>
                <p className="mini" style={{ marginTop: 0 }}>By stage</p>
                {stagesFor(p).map((s) => <div className="row" key={s}><span>{s}</span><b>{mine.filter((x) => x.stage === s).length}</b></div>)}
              </div>
              <div>
                <p className="mini" style={{ marginTop: 0 }}>Totals</p>
                <div className="row"><span>Active deals</span><b>{open.filter((x) => x.pipeline === p).length}</b></div>
                <div className="row"><span>Expected commission (active)</span><b>{php(sum(open.filter((x) => x.pipeline === p), "expected_commission")) || "₱0"}</b></div>
                <div className="row"><span>Closed {p === "sales" ? "sales" : "leases"} (all time)</span><b>{wonHere.length}</b></div>
                <div className="row"><span>Closed in {year}</span><b>{thisYear.length}</b></div>
                <div className="row"><span>Actual commission (all time)</span><b>{php(sum(wonHere, "actual_commission")) || "₱0"}</b></div>
                <div className="row"><span>Actual commission ({year})</span><b>{php(sum(thisYear, "actual_commission")) || "₱0"}</b></div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export const metadata = { title: "Reports" };
