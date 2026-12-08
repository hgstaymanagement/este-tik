import Link from "next/link";
import { formatManila, manilaDayBounds } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { completeFollowUp } from "./actions";

type FU = { id: string; title: string; due_at: string; status: string; priority: string; method: string | null; contacts: { full_name: string } };
const SELECT = "id,title,due_at,status,priority,method,contacts(full_name)";
const WHEN = { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" } as const;

function Item({ f, overdue }: { f: FU; overdue?: boolean }) {
  return (
    <div className="row">
      <Link href={`/follow-ups/${f.id}`} className="rowlink" style={{ flex: 1 }}>
        <b>{f.contacts.full_name}: {f.title}</b>
        <span className="meta">{[f.priority !== "Normal" ? f.priority : null, f.method, formatManila(f.due_at, WHEN)].filter(Boolean).join(" · ")}</span>
      </Link>
      {f.status === "pending" && (
        <form action={completeFollowUp.bind(null, f.id)}><button className={`btn small${overdue ? "" : " quiet"}`} style={{ minHeight: 40 }} aria-label={`Mark done: ${f.title}`}>Done</button></form>
      )}
    </div>
  );
}

export default async function FollowUpsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const sb = await createClient();
  const now = new Date();
  const { end } = manilaDayBounds(now);

  if (view === "history") {
    const { data } = await sb.from("follow_ups").select(SELECT).in("status", ["completed", "cancelled"]).order("updated_at", { ascending: false }).limit(60).returns<FU[]>();
    return (
      <div className="page">
        <div className="pagehead"><h1>Follow-up history</h1><Link className="btn quiet" href="/follow-ups">Back to open</Link></div>
        <section className="tile">
          {(data ?? []).map((f) => <Item key={f.id} f={f} />)}
          {!data?.length && <p className="empty">Nothing completed or cancelled yet.</p>}
        </section>
      </div>
    );
  }

  const { data } = await sb.from("follow_ups").select(SELECT).eq("status", "pending").order("due_at").limit(300).returns<FU[]>();
  const all = data ?? [];
  const overdue = all.filter((f) => new Date(f.due_at) < now);
  const today = all.filter((f) => new Date(f.due_at) >= now && new Date(f.due_at) < end);
  const upcoming = all.filter((f) => new Date(f.due_at) >= end);
  return (
    <div className="page">
      <div className="pagehead">
        <h1>Follow-ups</h1>
        <div className="inline"><Link className="btn quiet" href="/follow-ups?view=history">History</Link><Link className="btn" href="/follow-ups/new">Add follow-up</Link></div>
      </div>
      {overdue.length > 0 && (
        <section className="tile urgent" aria-labelledby="h-o">
          <h2 id="h-o">Overdue ({overdue.length})</h2>
          {overdue.map((f) => <Item key={f.id} f={f} overdue />)}
        </section>
      )}
      <section className="tile" aria-labelledby="h-t">
        <h2 id="h-t">Due today ({today.length})</h2>
        {today.map((f) => <Item key={f.id} f={f} />)}
        {!today.length && <p className="empty">Nothing else due today.</p>}
      </section>
      <section className="tile" aria-labelledby="h-u">
        <h2 id="h-u">Upcoming ({upcoming.length})</h2>
        {upcoming.map((f) => <Item key={f.id} f={f} />)}
        {!upcoming.length && <p className="empty">No upcoming follow-ups. Schedule one so no lead goes quiet.</p>}
      </section>
    </div>
  );
}

export const metadata = { title: "Follow-ups" };
