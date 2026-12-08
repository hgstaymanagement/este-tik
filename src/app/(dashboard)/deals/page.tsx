import Link from "next/link";
import { PIPELINES, PIPELINE_LABEL, isClosed, stagesFor } from "@/lib/constants";
import { php } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type D = {
  id: string; reference: string; pipeline: string; stage: string; deal_amount: number | null; expected_closing: string | null;
  expected_commission: number | null; contacts: { full_name: string }; deal_properties: { properties: { title: string } }[];
};

function Row({ d }: { d: D }) {
  return (
    <Link href={`/deals/${d.id}`} className="row rowlink">
      <div>
        <b>{d.contacts.full_name}: {d.deal_properties[0]?.properties.title ?? "No property"}</b>
        <span className="meta">{[d.reference, d.expected_closing && `closing ${d.expected_closing}`].filter(Boolean).join(" · ")}</span>
      </div>
      <b>{php(d.deal_amount)}{d.pipeline === "lease" && d.deal_amount ? "/mo" : ""}</b>
    </Link>
  );
}

export default async function DealsPage() {
  const sb = await createClient();
  const { data } = await sb.from("deals")
    .select("id,reference,pipeline,stage,deal_amount,expected_closing,expected_commission,contacts(full_name),deal_properties(properties(title))")
    .is("archived_at", null).order("updated_at", { ascending: false }).limit(500).returns<D[]>();
  const all = data ?? [];
  return (
    <div className="page">
      <div className="pagehead">
        <h1>Deals</h1>
        <div className="inline"><Link className="btn quiet" href="/viewings">Viewings</Link><Link className="btn" href="/deals/new">Create deal</Link></div>
      </div>
      {PIPELINES.map((p) => {
        const mine = all.filter((d) => d.pipeline === p);
        const open = mine.filter((d) => !isClosed(d.stage));
        const closed = mine.filter((d) => isClosed(d.stage));
        const value = open.reduce((a, d) => a + Number(d.deal_amount ?? 0), 0);
        const commission = open.reduce((a, d) => a + Number(d.expected_commission ?? 0), 0);
        return (
          <section key={p} className="tile" aria-labelledby={`h-${p}`}>
            <h2 id={`h-${p}`}>{PIPELINE_LABEL[p]} pipeline</h2>
            <p className="sub" style={{ marginTop: 0 }}>{open.length} active · {php(value) || "₱0"}{p === "lease" ? "/month" : ""} · expected commission {php(commission) || "₱0"}</p>
            {stagesFor(p).filter((s) => !isClosed(s)).map((s) => {
              const here = open.filter((d) => d.stage === s);
              if (!here.length) return null;
              return <div key={s}><p className="sub" style={{ fontWeight: 600 }}>{s} ({here.length})</p>{here.map((d) => <Row key={d.id} d={d} />)}</div>;
            })}
            {!open.length && <p className="empty">No active {p === "sales" ? "sales" : "leasing"} deals.</p>}
            {closed.length > 0 && (
              <details><summary className="sub" style={{ cursor: "pointer", minHeight: 44, display: "flex", alignItems: "center" }}>Closed ({closed.length})</summary>
                {closed.map((d) => <div key={d.id}><p className="meta" style={{ margin: ".5rem 0 0" }}>{d.stage}</p><Row d={d} /></div>)}
              </details>
            )}
          </section>
        );
      })}
    </div>
  );
}

export const metadata = { title: "Deals" };
