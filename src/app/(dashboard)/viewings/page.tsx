import Link from "next/link";
import { formatManila } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { completeViewing, setViewingStatus } from "./actions";

type V = { id: string; scheduled_at: string; status: string; notes: string | null; feedback: string | null; contacts: { id: string; full_name: string }; properties: { id: string; title: string } };
const WHEN = { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" } as const;
const SEL = "id,scheduled_at,status,notes,feedback,contacts(id,full_name),properties(id,title)";

function Item({ v, actions }: { v: V; actions?: boolean }) {
  return (
    <div className="row" style={{ display: "block" }}>
      <b><Link href={`/properties/${v.properties.id}`}>{v.properties.title}</Link></b>
      <span className="meta" style={{ display: "block" }}><Link href={`/contacts/${v.contacts.id}`}>{v.contacts.full_name}</Link> · {formatManila(v.scheduled_at, WHEN)}{v.status !== "scheduled" ? ` · ${v.status.replace("_", " ")}` : ""}</span>
      {v.notes && <span className="meta" style={{ display: "block" }}>{v.notes}</span>}
      {v.feedback && <span className="meta" style={{ display: "block" }}>Feedback: {v.feedback}</span>}
      {actions && (
        <details style={{ marginTop: ".5rem" }}>
          <summary className="btn quiet small" style={{ display: "inline-flex" }}>Record outcome</summary>
          <form action={completeViewing.bind(null, v.id)} className="page" style={{ marginTop: ".5rem" }}>
            <label>Client feedback (optional)<textarea name="feedback" rows={3} /></label>
            <div className="inline">
              <button className="btn">Completed, then schedule follow-up</button>
              <button className="btn quiet" formAction={setViewingStatus.bind(null, v.id, "no_show")}>No-show</button>
              <button className="btn quiet" formAction={setViewingStatus.bind(null, v.id, "cancelled")}>Cancel viewing</button>
            </div>
          </form>
        </details>
      )}
    </div>
  );
}

export default async function ViewingsPage() {
  const sb = await createClient();
  const [{ data: open }, { data: past }] = await Promise.all([
    sb.from("viewings").select(SEL).eq("status", "scheduled").order("scheduled_at").limit(100).returns<V[]>(),
    sb.from("viewings").select(SEL).neq("status", "scheduled").order("scheduled_at", { ascending: false }).limit(20).returns<V[]>(),
  ]);
  const now = new Date();
  const due = (open ?? []).filter((v) => new Date(v.scheduled_at) < now);
  const upcoming = (open ?? []).filter((v) => new Date(v.scheduled_at) >= now);
  return (
    <div className="page">
      <div className="pagehead"><h1>Viewings</h1><Link className="btn" href="/viewings/new">Schedule viewing</Link></div>
      {due.length > 0 && <section className="tile urgent"><h2>Needs an outcome ({due.length})</h2>{due.map((v) => <Item key={v.id} v={v} actions />)}</section>}
      <section className="tile"><h2>Upcoming ({upcoming.length})</h2>
        {upcoming.map((v) => <Item key={v.id} v={v} actions />)}
        {!upcoming.length && <p className="empty">No viewings scheduled.</p>}
      </section>
      {(past?.length ?? 0) > 0 && <section className="tile"><h2>Recent</h2>{past!.map((v) => <Item key={v.id} v={v} />)}</section>}
    </div>
  );
}

export const metadata = { title: "Viewings" };
