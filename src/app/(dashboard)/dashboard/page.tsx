import Link from "next/link";
import { isClosed } from "@/lib/constants";
import { formatManila, manilaDayBounds } from "@/lib/dates";
import { attention } from "@/lib/deals";
import { createClient } from "@/lib/supabase/server";

type FU = { id: string; title: string; due_at: string; method: string | null; contacts: { full_name: string } | null };
type View = { id: string; scheduled_at: string; contacts: { full_name: string }; properties: { title: string } };
type Act = { id: string; channel: string; direction: string; occurred_at: string; summary: string; contacts: { id: string; full_name: string } };
type Deal = { id: string; reference: string; stage: string; expected_closing: string | null; contacts: { full_name: string } };
const WHEN = { weekday: "short", hour: "numeric", minute: "2-digit" } as const;
const DAY = { day: "numeric", month: "short" } as const;

function Rows({ items, empty }: { items: FU[]; empty: string }) {
  if (!items.length) return <p className="empty">{empty}</p>;
  return items.map((f) => (
    <Link className="row rowlink" href={`/follow-ups/${f.id}`} key={f.id}>
      <div>
        <b>{f.contacts?.full_name}: {f.title}</b>
        <span className="meta">{[f.method, formatManila(f.due_at, WHEN)].filter(Boolean).join(", ")}</span>
      </div>
    </Link>
  ));
}

export default async function DashboardPage() {
  const sb = await createClient();
  const now = new Date();
  const iso = now.toISOString();
  const { start, end } = manilaDayBounds(now);
  const count = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);
  const head = { count: "exact", head: true } as const;
  const fu = "id,title,due_at,method,contacts(full_name)";

  const [contacts, leads, properties, matches, overdueN, dueN, viewingsN, closedN, overdue, today, views, acts, newContacts, newProps, deals, history] = await Promise.all([
    count(sb.from("contacts").select("id", head).is("archived_at", null)),
    count(sb.from("contacts").select("id", head).in("status", ["New", "Contacted", "Qualified", "Active"])),
    count(sb.from("properties").select("id", head).in("listing_status", ["Available", "Reserved", "Under Negotiation"]).is("archived_at", null)),
    count(sb.from("property_matches").select("id", head).eq("status", "suggested")),
    count(sb.from("follow_ups").select("id", head).eq("status", "pending").lt("due_at", iso)),
    count(sb.from("follow_ups").select("id", head).eq("status", "pending").gte("due_at", start.toISOString()).lt("due_at", end.toISOString())),
    count(sb.from("viewings").select("id", head).eq("status", "scheduled").gte("scheduled_at", iso)),
    count(sb.from("deals").select("id", head).in("stage", ["Closed Won", "Move-in / Closed Won"])),
    sb.from("follow_ups").select(fu).eq("status", "pending").lt("due_at", iso).order("due_at").limit(6).returns<FU[]>(),
    sb.from("follow_ups").select(fu).eq("status", "pending").gte("due_at", iso).lt("due_at", end.toISOString()).order("due_at").limit(6).returns<FU[]>(),
    sb.from("viewings").select("id,scheduled_at,contacts(full_name),properties(title)").eq("status", "scheduled").gte("scheduled_at", iso).order("scheduled_at").limit(5).returns<View[]>(),
    sb.from("activities").select("id,channel,direction,occurred_at,summary,contacts(id,full_name)").order("occurred_at", { ascending: false }).limit(6).returns<Act[]>(),
    sb.from("contacts").select("id,full_name,created_at").is("archived_at", null).order("created_at", { ascending: false }).limit(4),
    sb.from("properties").select("id,title,created_at").is("archived_at", null).order("created_at", { ascending: false }).limit(4),
    sb.from("deals").select("id,reference,stage,expected_closing,contacts(full_name)").is("archived_at", null).limit(200).returns<Deal[]>(),
    sb.from("deal_stage_history").select("deal_id,changed_at").order("changed_at", { ascending: false }).limit(1000),
  ]);

  const active = (deals.data ?? []).filter((d) => !isClosed(d.stage));
  const lastChange = new Map<string, string>();
  (history.data ?? []).forEach((h) => { if (!lastChange.has(h.deal_id)) lastChange.set(h.deal_id, h.changed_at); });
  const needAttention = active
    .map((d) => ({ d, why: attention(d, lastChange.get(d.id) ?? null) }))
    .filter((x): x is { d: Deal; why: string } => !!x.why)
    .slice(0, 5);

  const stats: [number, string][] = [
    [contacts, "Contacts"], [leads, "Active leads"], [properties, "Active properties"], [dueN, "Due today"],
    [viewingsN, "Upcoming viewings"], [active.length, "Active deals"], [closedN, "Closed transactions"], [matches, "Potential matches"],
  ];

  return (
    <div className="grid">
      <h1 className="sr-only">Dashboard</h1>
      <section className="tile urgent t-over" aria-labelledby="h-over">
        <h2 id="h-over">Overdue follow-ups</h2>
        <Rows items={overdue.data ?? []} empty="Nothing overdue. Add a contact and schedule the first follow-up." />
      </section>
      <section className="tile urgent t-count" aria-label="Overdue count">
        <div className="num">{overdueN}</div>
        <p className="sub">follow-ups waiting on you</p>
      </section>
      <section className="tile t-today" aria-labelledby="h-today">
        <h2 id="h-today">Due today</h2>
        <Rows items={today.data ?? []} empty="No follow-ups left for today." />
      </section>
      <section className="tile t-stats" aria-labelledby="h-stats">
        <h2 id="h-stats">At a glance</h2>
        <div className="stats">{stats.map(([n, label]) => <div className="stat" key={label}><div className="n">{n}</div><p className="sub">{label}</p></div>)}</div>
      </section>
      <section className="tile t-quick" aria-labelledby="h-q">
        <h2 id="h-q">Quick actions</h2>
        <div className="actions">
          <Link className="btn" href="/contacts/new">Add contact</Link>
          <Link className="btn" href="/properties/new">Add property</Link>
          <Link className="btn" href="/matching/new">Add requirement</Link>
          <Link className="btn" href="/follow-ups/new">Schedule follow-up</Link>
          <Link className="btn" href="/activities/new">Record communication</Link>
          <Link className="btn" href="/deals/new">Create deal</Link>
        </div>
      </section>
      <section className="tile t-view" aria-labelledby="h-view">
        <h2 id="h-view">Upcoming viewings</h2>
        {(views.data ?? []).map((v) => (
          <Link className="row rowlink" href="/viewings" key={v.id}>
            <div><b>{v.properties.title}</b><span className="meta">{v.contacts.full_name} · {formatManila(v.scheduled_at, WHEN)}</span></div>
          </Link>
        ))}
        {!views.data?.length && <p className="empty">No viewings scheduled. <Link href="/viewings/new">Schedule one</Link></p>}
      </section>
      <section className="tile t-deals" aria-labelledby="h-deals">
        <h2 id="h-deals">Deals needing attention</h2>
        {needAttention.map(({ d, why }) => (
          <Link className="row rowlink" href={`/deals/${d.id}`} key={d.id}>
            <div><b>{d.contacts.full_name}</b><span className="meta">{d.reference} · {d.stage}</span></div>
            <span className="meta" style={{ textAlign: "right" }}>{why}</span>
          </Link>
        ))}
        {!needAttention.length && <p className="empty">{active.length ? "Every open deal is moving." : "No active deals yet."}</p>}
      </section>
      <section className="tile t-act" aria-labelledby="h-act">
        <h2 id="h-act">Recent activity</h2>
        {(acts.data ?? []).map((a) => (
          <Link className="row rowlink" href={`/contacts/${a.contacts.id}`} key={a.id}>
            <div><b>{a.contacts.full_name}</b><span className="meta">{a.direction === "incoming" ? "Received" : "Sent"} via {a.channel}: {a.summary.slice(0, 90)}</span></div>
            <span className="meta">{formatManila(a.occurred_at, DAY)}</span>
          </Link>
        ))}
        {!acts.data?.length && <p className="empty">No communication logged yet.</p>}
      </section>
      <section className="tile t-recent" aria-labelledby="h-rec">
        <h2 id="h-rec">Recently added</h2>
        <p className="mini">Contacts</p>
        {(newContacts.data ?? []).map((c) => <Link className="row rowlink" href={`/contacts/${c.id}`} key={c.id}><b>{c.full_name}</b><span className="meta">{formatManila(c.created_at, DAY)}</span></Link>)}
        {!newContacts.data?.length && <p className="empty">None yet.</p>}
        <p className="mini">Properties</p>
        {(newProps.data ?? []).map((p) => <Link className="row rowlink" href={`/properties/${p.id}`} key={p.id}><b>{p.title}</b><span className="meta">{formatManila(p.created_at, DAY)}</span></Link>)}
        {!newProps.data?.length && <p className="empty">None yet.</p>}
      </section>
    </div>
  );
}

export const metadata = { title: "Dashboard" };
