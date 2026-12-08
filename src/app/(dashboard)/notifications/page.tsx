import Link from "next/link";
import { formatManila } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { markAllRead, markRead } from "./actions";

type N = { id: string; title: string; body: string | null; status: string; kind: string; follow_up_id: string | null; created_at: string; sent_at: string | null; error: string | null; attempts: number };
const WHEN = { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" } as const;
const EMAIL_STATE: Record<string, string> = { pending: "Waiting to send", sent: "Sent", failed: "Failed", read: "Sent" };

export default async function NotificationsPage() {
  const sb = await createClient();
  const cols = "id,title,body,status,kind,follow_up_id,created_at,sent_at,error,attempts";
  const [{ data: inbox }, { data: email }] = await Promise.all([
    sb.from("notifications").select(cols).eq("channel", "in_app").order("created_at", { ascending: false }).limit(50).returns<N[]>(),
    sb.from("notifications").select(cols).eq("channel", "email").order("created_at", { ascending: false }).limit(20).returns<N[]>(),
  ]);
  const unread = (inbox ?? []).filter((n) => n.status === "sent").length;
  return (
    <div className="page">
      <div className="pagehead">
        <h1>Notifications</h1>
        {unread > 0 && <form action={markAllRead}><button className="btn quiet">Mark all read</button></form>}
      </div>
      <section className="tile" aria-label="In-app notifications">
        {(inbox ?? []).map((n) => (
          <div className="row" key={n.id} style={{ opacity: n.status === "read" ? 0.6 : 1 }}>
            <div style={{ flex: 1 }}>
              <b>{n.title}</b>
              <span className="meta" style={{ display: "block", whiteSpace: "pre-wrap" }}>{n.body}</span>
              <span className="meta">{formatManila(n.created_at, WHEN)}{n.follow_up_id && <> · <Link href={`/follow-ups/${n.follow_up_id}`}>Open follow-up</Link></>}</span>
            </div>
            {n.status === "sent" && <form action={markRead.bind(null, n.id)}><button className="btn quiet small" style={{ minHeight: 40 }}>Read</button></form>}
          </div>
        ))}
        {!inbox?.length && <p className="empty">Nothing yet. Overdue follow-ups and the daily summary appear here.</p>}
      </section>
      <section className="tile" aria-label="Email delivery">
        <h2>Email delivery</h2>
        {(email ?? []).map((n) => (
          <div className="row" key={n.id}>
            <div>
              <b>{n.title}</b>
              <span className="meta" style={{ display: "block" }}>{formatManila(n.created_at, WHEN)}</span>
              {n.error && <span className={`meta ${n.status === "failed" ? "danger" : ""}`} style={{ display: "block" }}>{n.error}</span>}
            </div>
            <span className="meta">{EMAIL_STATE[n.status] ?? n.status}</span>
          </div>
        ))}
        {!email?.length && <p className="empty">No emails queued yet. The first daily summary is created at your reminder time when something is due.</p>}
      </section>
    </div>
  );
}

export const metadata = { title: "Notifications" };
