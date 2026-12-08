import Link from "next/link";
import { notFound } from "next/navigation";
import { formatManila, manilaParts } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { cancelFollowUp, completeFollowUp, rescheduleFollowUp } from "../actions";

type FU = {
  id: string; title: string; due_at: string; status: string; priority: string; method: string | null; notes: string | null;
  completed_at: string | null; rescheduled_count: number;
  contacts: { id: string; full_name: string }; properties: { id: string; title: string } | null; requirements: { id: string; reference: string } | null;
};

export default async function FollowUpPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data: f } = await sb.from("follow_ups").select("*, contacts(id,full_name), properties(id,title), requirements(id,reference)").eq("id", id).maybeSingle<FU>();
  if (!f) notFound();
  const pending = f.status === "pending";
  const overdue = pending && new Date(f.due_at) < new Date();
  const when = manilaParts(f.due_at);
  const fmt = { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" } as const;
  const facts: [string, React.ReactNode][] = [
    ["Contact", <Link key="c" href={`/contacts/${f.contacts.id}`}>{f.contacts.full_name}</Link>],
    ["Due", formatManila(f.due_at, fmt)], ["How", f.method], ["Priority", f.priority],
    ["Property", f.properties && <Link key="p" href={`/properties/${f.properties.id}`}>{f.properties.title}</Link>],
    ["Requirement", f.requirements && <Link key="r" href={`/matching/${f.requirements.id}`}>{f.requirements.reference}</Link>],
    ["Rescheduled", f.rescheduled_count ? `${f.rescheduled_count} time${f.rescheduled_count === 1 ? "" : "s"}` : null],
    ["Completed", f.completed_at && formatManila(f.completed_at, fmt)],
  ];
  return (
    <div className="page">
      <div className="pagehead">
        <div>
          <h1>{f.title}</h1>
          <p className={`sub ${overdue ? "danger" : ""}`}>{overdue ? "Overdue" : f.status[0].toUpperCase() + f.status.slice(1)}</p>
        </div>
        {pending && <Link className="btn" href={`/follow-ups/${id}/edit`}>Edit</Link>}
      </div>
      <section className={`tile ${overdue ? "urgent" : ""}`}>
        <dl className="facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {f.notes && <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{f.notes}</p>}
      </section>
      {pending && (
        <>
          <section className="tile">
            <h2>Mark as done</h2>
            <form action={completeFollowUp.bind(null, id)} className="page">
              <label>What happened? (optional, saved to {f.contacts.full_name}&apos;s activity)<textarea name="outcome" rows={3} /></label>
              <div><button className="btn">Done, then schedule the next one</button></div>
            </form>
          </section>
          <section className="tile">
            <h2>Reschedule</h2>
            <form action={rescheduleFollowUp.bind(null, id)} className="inline">
              <label>New date (Manila)<input type="date" name="due_date" defaultValue={when.date} required /></label>
              <label>New time<input type="time" name="due_time" defaultValue={when.time} required /></label>
              <button className="btn quiet">Reschedule</button>
            </form>
          </section>
          <section className="tile">
            <form action={cancelFollowUp.bind(null, id)}><button className="btn quiet">Cancel this follow-up</button></form>
          </section>
        </>
      )}
    </div>
  );
}

export const metadata = { title: "Follow-up" };
