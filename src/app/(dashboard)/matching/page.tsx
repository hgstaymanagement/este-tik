import Link from "next/link";
import { php } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { recomputeAll } from "./actions";

type Req = { id: string; reference: string; transaction_type: string; category: string | null; budget_max: number | null; contacts: { full_name: string } };
type M = { requirement_id: string; score: number; status: string };

export default async function MatchingPage() {
  const sb = await createClient();
  const { data: reqs } = await sb.from("requirements").select("id,reference,transaction_type,category,budget_max,contacts(full_name)").eq("status", "Active").order("updated_at", { ascending: false }).limit(100).returns<Req[]>();
  const ids = (reqs ?? []).map((r) => r.id);
  const { data: ms } = ids.length ? await sb.from("property_matches").select("requirement_id,score,status").in("requirement_id", ids).in("status", ["suggested", "accepted"]).returns<M[]>() : { data: [] as M[] };
  const stat = (id: string) => {
    const mine = (ms ?? []).filter((m) => m.requirement_id === id);
    return { n: mine.filter((m) => m.status === "suggested").length, best: mine.reduce((a, m) => Math.max(a, m.score ?? 0), 0) };
  };
  return (
    <div className="page">
      <div className="pagehead">
        <h1>Matching</h1>
        <div className="inline">
          <form action={recomputeAll}><button className="btn quiet">Recalculate all</button></form>
          <Link className="btn" href="/matching/new">Add requirement</Link>
        </div>
      </div>
      <section className="tile" aria-label="Active requirements">
        <h2>Active requirements</h2>
        {(reqs ?? []).map((r) => {
          const s = stat(r.id);
          return (
            <Link key={r.id} href={`/matching/${r.id}`} className="row rowlink">
              <div>
                <b>{r.contacts.full_name}: {r.transaction_type === "Buy" ? "wants to buy" : "wants to lease"}{r.category ? ` ${r.category}` : ""}</b>
                <span className="meta">{[r.reference, r.budget_max ? `up to ${php(r.budget_max)}${r.transaction_type === "Lease" ? "/month" : ""}` : null].filter(Boolean).join(" · ")}</span>
              </div>
              <span className="meta" style={{ textAlign: "right" }}>{s.n ? `${s.n} to review, best ${s.best}%` : "No suggestions"}</span>
            </Link>
          );
        })}
        {!reqs?.length && <p className="empty">No active requirements. Record what a buyer or tenant is looking for and the matches appear here.</p>}
      </section>
    </div>
  );
}

export const metadata = { title: "Matching" };
