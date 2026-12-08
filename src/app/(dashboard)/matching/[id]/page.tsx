import Link from "next/link";
import { notFound } from "next/navigation";
import { MatchCard, type MatchRow } from "@/components/match-card";
import { REQ_STATUSES } from "@/lib/constants";
import { php, priceLine } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { addManualMatch, setRequirementStatus } from "../actions";

type Prop = { id: string; title: string; listing_status: string; transaction_type: string; sale_price: number | null; monthly_rent: number | null; city: string | null; province: string | null };
type MatchWithProp = MatchRow & { properties: Prop };

export default async function RequirementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: r }, { data: locs }, { data: matches }, { data: allProps }] = await Promise.all([
    sb.from("requirements").select("*, contacts(id,full_name)").eq("id", id).maybeSingle(),
    sb.from("requirement_locations").select("location").eq("requirement_id", id),
    sb.from("property_matches")
      .select("id,score,quality_label,status,source,sent_at,matched_criteria,unmet_mandatory,conflicting_criteria,unknown_criteria,score_breakdown,properties(id,title,listing_status,transaction_type,sale_price,monthly_rent,city,province)")
      .eq("requirement_id", id).order("score", { ascending: false }).returns<MatchWithProp[]>(),
    sb.from("properties").select("id,title,listing_ref").is("archived_at", null).order("title").limit(500),
  ]);
  if (!r) notFound();
  const contact = r.contacts as { id: string; full_name: string };
  const open = (matches ?? []).filter((m) => m.status !== "dismissed");
  const dismissed = (matches ?? []).filter((m) => m.status === "dismissed");
  const card = (m: MatchWithProp) => (
    <MatchCard key={m.id} m={m} title={m.properties.title} href={`/properties/${m.properties.id}`}
      subtitle={[m.properties.listing_status, [m.properties.city, m.properties.province].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
      price={priceLine(m.properties)} links={[{ label: "View client", href: `/contacts/${contact.id}` }]} />
  );
  const facts: [string, string | null][] = [
    ["Wants to", r.transaction_type === "Buy" ? "Buy" : "Lease"], ["Category", r.category],
    ["Budget", r.budget_min || r.budget_max ? [r.budget_min && php(r.budget_min), r.budget_max && php(r.budget_max)].filter(Boolean).join(" to ") : null],
    ["Locations", (locs ?? []).map((l) => l.location).join(", ") || null],
    ["Lot area", r.lot_min || r.lot_max ? `${r.lot_min ?? "any"} to ${r.lot_max ?? "any"} sqm` : null],
    ["Floor area", r.floor_min || r.floor_max ? `${r.floor_min ?? "any"} to ${r.floor_max ?? "any"} sqm` : null],
    ["Bedrooms", r.bedrooms && `${r.bedrooms}+`], ["Bathrooms", r.bathrooms && `${r.bathrooms}+`], ["Parking", r.parking_required && `${r.parking_required}+`],
    ["Furnishing", r.furnishing], ["Must have", r.required_features?.join(", ") || null], ["Nice to have", r.preferred_features?.join(", ") || null],
    ["Timeline", [r.timeline, r.timeline_notes].filter(Boolean).join(", ") || null],
  ];
  return (
    <div className="page">
      <div className="pagehead">
        <div>
          <h1>{contact.full_name}</h1>
          <p className="sub">{r.reference} · <Link href={`/contacts/${contact.id}`}>View client</Link></p>
        </div>
        <Link className="btn" href={`/matching/${id}/edit`}>Edit</Link>
      </div>
      <section className="tile">
        <dl className="facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {r.notes && <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{r.notes}</p>}
        <form action={setRequirementStatus.bind(null, id)} className="inline" style={{ marginTop: "1rem" }}>
          <label>Status<select name="status" defaultValue={r.status}>{REQ_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <button className="btn quiet">Update</button>
        </form>
      </section>
      <h2 style={{ margin: ".5rem 0 0" }}>Matching properties</h2>
      {open.map(card)}
      {!open.length && <p className="tile empty">{r.status === "Active" ? "No properties match yet. Matches appear automatically as listings are added or updated." : "Suggestions are only made for active requirements."}</p>}
      <section className="tile">
        <h2>Add a property manually</h2>
        <form action={addManualMatch.bind(null, id)} className="inline">
          <label>Property<select name="property_id" required defaultValue=""><option value="" disabled>Choose a property</option>{(allProps ?? []).map((p) => <option key={p.id} value={p.id}>{p.listing_ref} · {p.title}</option>)}</select></label>
          <button className="btn">Add match</button>
        </form>
        <p className="sub">Use this when a property is worth showing even if some criteria do not match. The score still shows what does not.</p>
      </section>
      {dismissed.length > 0 && <details><summary className="tile" style={{ cursor: "pointer" }}>Dismissed ({dismissed.length})</summary><div className="page" style={{ marginTop: ".75rem" }}>{dismissed.map(card)}</div></details>}
    </div>
  );
}

export const metadata = { title: "Requirement" };
