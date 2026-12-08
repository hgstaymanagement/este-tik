import Link from "next/link";
import { setMatchStatus } from "@/app/(dashboard)/matching/actions";

export type MatchRow = {
  id: string; score: number | null; quality_label: string | null; status: string; source: string; sent_at: string | null;
  matched_criteria: string[]; unmet_mandatory: string[]; conflicting_criteria: string[]; unknown_criteria: string[];
  score_breakdown: Record<string, { earned: number; weight: number; applicable: boolean }>;
};
const GROUPS: Record<string, string> = { location: "Location", budget: "Budget", category: "Category", area: "Area", rooms: "Rooms and parking", other: "Other preferences" };

function List({ title, items, tone }: { title: string; items: string[]; tone?: "danger" }) {
  if (!items?.length) return null;
  return (
    <div>
      <p className={`sub ${tone ?? ""}`} style={{ fontWeight: 600 }}>{title}</p>
      <ul style={{ margin: ".25rem 0 0", paddingLeft: "1.25rem" }}>{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
}

type Props = { m: MatchRow; title: string; subtitle?: string; href: string; links?: { label: string; href: string }[]; price?: string };

export function MatchCard({ m, title, subtitle, href, links = [], price }: Props) {
  const act = (status: string, label: string, quiet = true) => (
    <form action={setMatchStatus.bind(null, m.id, status)}><button className={quiet ? "btn quiet" : "btn"} style={{ minHeight: 40 }}>{label}</button></form>
  );
  return (
    <article className="tile match">
      <div className="pagehead" style={{ margin: 0 }}>
        <div>
          <Link href={href} className="rowlink"><b>{title}</b></Link>
          {subtitle && <p className="meta" style={{ margin: 0 }}>{subtitle}</p>}
          {price && <p className="meta" style={{ margin: 0 }}>{price}</p>}
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="stat"><div className="n">{m.score ?? 0}%</div></div>
          <span className={`meta ${m.unmet_mandatory?.length ? "danger" : ""}`}>{m.quality_label}</span>
        </div>
      </div>
      {m.unmet_mandatory?.length > 0 && <p className="notice warn" role="note">{m.unmet_mandatory.length} requirement{m.unmet_mandatory.length === 1 ? "" : "s"} not met. A high score does not mean this is suitable.</p>}
      <details>
        <summary>Why this score</summary>
        <div className="page" style={{ marginTop: ".75rem" }}>
          <List title="Unmet mandatory requirements" items={m.unmet_mandatory} tone="danger" />
          <List title="Conflicts" items={m.conflicting_criteria} />
          <List title="Unknown or not listed" items={m.unknown_criteria} />
          <List title="Matching" items={m.matched_criteria} />
          <p className="meta" style={{ margin: 0 }}>
            {Object.entries(m.score_breakdown ?? {}).filter(([, b]) => b.applicable).map(([k, b]) => `${GROUPS[k] ?? k} ${b.earned}/${b.weight}`).join(" · ")}
          </p>
        </div>
      </details>
      <div className="inline" style={{ marginTop: ".75rem" }}>
        {m.status === "suggested" && act("accepted", "Accept", false)}
        {(m.status === "suggested" || m.status === "accepted") && act("sent", "Record as sent")}
        {m.status !== "dismissed" && act("dismissed", "Dismiss")}
        {m.status === "dismissed" && act("suggested", "Restore")}
        {links.map((l) => <Link key={l.label} className="btn quiet" style={{ minHeight: 40 }} href={l.href}>{l.label}</Link>)}
      </div>
      <p className="meta" style={{ margin: ".5rem 0 0" }}>
        {m.status === "sent" && m.sent_at ? `Recorded as sent ${new Date(m.sent_at).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", day: "numeric", month: "short" })}` : m.status === "accepted" ? "Accepted" : m.status === "dismissed" ? "Dismissed" : "Suggested"}
        {m.source === "manual" ? " · added manually" : ""}
      </p>
    </article>
  );
}
