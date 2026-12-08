import Link from "next/link";
import { notFound } from "next/navigation";
import { CONTACT_STATUSES } from "@/lib/constants";
import { formatManila } from "@/lib/dates";
import { completeFollowUp } from "../../follow-ups/actions";
import { channelLinks } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { setContactStatus } from "../actions";

type Owned = { properties: { id: string; title: string; listing_ref: string; listing_status: string } };

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: c }, { data: roles }, { data: owned }, { data: reqs }, { data: fus }, { data: acts }, { data: deals }] = await Promise.all([
    sb.from("contacts").select("*").eq("id", id).maybeSingle(),
    sb.from("contact_roles").select("role").eq("contact_id", id),
    sb.from("property_owners").select("properties(id,title,listing_ref,listing_status)").eq("contact_id", id).returns<Owned[]>(),
    sb.from("requirements").select("id,reference,transaction_type,category,status").eq("contact_id", id).order("created_at", { ascending: false }),
    sb.from("follow_ups").select("id,title,due_at,priority").eq("contact_id", id).eq("status", "pending").order("due_at").limit(10),
    sb.from("activities").select("id,channel,direction,occurred_at,summary,feedback,next_action").eq("contact_id", id).order("occurred_at", { ascending: false }).limit(30),
    sb.from("deals").select("id,reference,pipeline,stage").eq("contact_id", id).is("archived_at", null).order("created_at", { ascending: false }),
  ]);
  if (!c) notFound();
  const links = channelLinks(c);
  const facts: [string, string | null][] = [
    ["Contact number", c.phone], ["Email", c.email], ["Company", c.company], ["Address", c.address],
    ["Lead source", c.lead_source], ["Added", formatManila(c.created_at, { day: "numeric", month: "short", year: "numeric" })],
  ];
  return (
    <div className="page">
      <div className="pagehead">
        <div>
          <h1>{c.full_name}</h1>
          <p className="sub">{(roles ?? []).map((r) => r.role).join(", ") || "No role set"}</p>
        </div>
        <div className="inline">
          <Link className="btn quiet" href={`/follow-ups/new?contact=${id}`}>Schedule follow-up</Link>
          <Link className="btn quiet" href={`/contacts/${id}/log`}>Log communication</Link>
          <Link className="btn quiet" href={`/viewings/new?contact=${id}`}>Schedule viewing</Link>
          <Link className="btn quiet" href={`/deals/new?contact=${id}`}>Create deal</Link>
          <Link className="btn" href={`/contacts/${id}/edit`}>Edit</Link>
        </div>
      </div>
      {links.length > 0 && (
        <section className="tile" aria-label="Reach out"><div className="chips">
          {links.map((l) => <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>)}
        </div></section>
      )}
      <section className="tile">
        <dl className="facts">
          {facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        {c.notes && <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{c.notes}</p>}
      </section>
      <section className="tile">
        <h2>Open follow-ups</h2>
        {(fus ?? []).map((f) => (
          <div className="row" key={f.id}>
            <Link href={`/follow-ups/${f.id}`} className="rowlink" style={{ flex: 1 }}>
              <b>{f.title}</b>
              <span className={`meta ${new Date(f.due_at) < new Date() ? "danger" : ""}`}>{new Date(f.due_at) < new Date() ? "Overdue, " : ""}{formatManila(f.due_at, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
            </Link>
            <form action={completeFollowUp.bind(null, f.id)}><button className="btn quiet small" style={{ minHeight: 40 }}>Done</button></form>
          </div>
        ))}
        {!fus?.length && <p className="empty">No open follow-ups. Schedule one so this lead does not go quiet.</p>}
      </section>
      <section className="tile">
        <h2>Status</h2>
        <form action={setContactStatus.bind(null, id)} className="inline">
          <label>Lead status<select name="status" defaultValue={c.status}>{CONTACT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <button className="btn quiet">Update</button>
        </form>
      </section>
      <section className="tile">
        <div className="pagehead" style={{ margin: 0 }}><h2 style={{ margin: 0 }}>Requirements</h2><Link className="btn quiet" href={`/matching/new?contact=${id}`}>Add requirement</Link></div>
        {(reqs ?? []).map((r) => (
          <Link key={r.id} href={`/matching/${r.id}`} className="row rowlink">
            <div><b>{r.transaction_type === "Buy" ? "Wants to buy" : "Wants to lease"}{r.category ? ` ${r.category}` : ""}</b><span className="meta">{r.reference}</span></div>
            <span className="meta">{r.status}</span>
          </Link>
        ))}
        {!reqs?.length && <p className="empty" style={{ marginTop: ".75rem" }}>No requirements yet.</p>}
      </section>
      {(deals ?? []).length > 0 && (
        <section className="tile">
          <h2>Deals</h2>
          {deals!.map((d) => (
            <Link key={d.id} href={`/deals/${d.id}`} className="row rowlink">
              <div><b>{d.reference}</b><span className="meta">{d.pipeline === "lease" ? "Leasing" : "Sales"}</span></div>
              <span className="meta">{d.stage}</span>
            </Link>
          ))}
        </section>
      )}
      <section className="tile">
        <h2>Activity</h2>
        {(acts ?? []).map((a) => (
          <div className="row" key={a.id} style={{ display: "block" }}>
            <b>{a.channel}, {a.direction}</b>
            <span className="meta" style={{ display: "block" }}>{formatManila(a.occurred_at, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</span>
            <p style={{ margin: ".25rem 0 0", whiteSpace: "pre-wrap" }}>{a.summary}</p>
            {a.feedback && <p className="meta" style={{ margin: ".25rem 0 0", whiteSpace: "pre-wrap" }}>Client feedback: {a.feedback}</p>}
            {a.next_action && <p className="meta" style={{ margin: ".25rem 0 0" }}>Next: {a.next_action} <Link href={`/follow-ups/new?contact=${id}&title=${encodeURIComponent(a.next_action)}`}>Schedule it</Link></p>}
          </div>
        ))}
        {!acts?.length && <p className="empty">No communication logged yet.</p>}
      </section>
      {(owned ?? []).length > 0 && (
        <section className="tile">
          <h2>Properties owned</h2>
          {owned!.map((o) => (
            <Link key={o.properties.id} href={`/properties/${o.properties.id}`} className="row rowlink">
              <div><b>{o.properties.title}</b><span className="meta">{o.properties.listing_ref}</span></div>
              <span className="meta">{o.properties.listing_status}</span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

export const metadata = { title: "Contact" };
