import Link from "next/link";
import { CATEGORIES, LISTING_STATUSES, TX_TYPES } from "@/lib/constants";
import { authorizationNote } from "@/lib/dates";
import { cleanQuery, priceLine } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type SP = { q?: string; status?: string; type?: string; category?: string };
const has = (list: readonly string[], v: string) => list.includes(v);

export default async function PropertiesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { q = "", status = "", type = "", category = "" } = await searchParams;
  const sb = await createClient();
  let query = sb.from("properties")
    .select("id,listing_ref,title,category,transaction_type,city,province,sale_price,monthly_rent,listing_status,authorization_expiry")
    .order("updated_at", { ascending: false }).limit(100);
  query = status === "Archived" ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (has(LISTING_STATUSES, status)) query = query.eq("listing_status", status);
  if (has(TX_TYPES, type)) query = query.eq("transaction_type", type);
  if (has(CATEGORIES, category)) query = query.eq("category", category);
  const term = cleanQuery(q);
  if (term) {
    query = query.or(["title", "listing_ref", "city", "barangay", "address", "neighborhood"].map((c) => `${c}.ilike.%${term}%`).join(","));
  }
  const { data: props } = await query;
  const filtered = Boolean(term || status || type || category);

  return (
    <div className="page">
      <div className="pagehead"><h1>Properties</h1><Link className="btn" href="/properties/new">Add property</Link></div>
      <form className="tile filters" role="search">
        <label>Search<input name="q" defaultValue={q} placeholder="Title, location, reference" /></label>
        <label>Status<select name="status" defaultValue={status}><option value="">All active</option>{[...LISTING_STATUSES, "Archived"].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Type<select name="type" defaultValue={type}><option value="">Any type</option>{TX_TYPES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Category<select name="category" defaultValue={category}><option value="">Any category</option>{CATEGORIES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <button className="btn">Search</button>
      </form>
      <section className="tile" aria-label="Property list">
        {(props ?? []).map((p) => {
          const note = authorizationNote(p.authorization_expiry);
          return (
            <Link key={p.id} href={`/properties/${p.id}`} className="row rowlink">
              <div>
                <b>{p.title}</b>
                <span className="meta">{[p.listing_ref, p.category, [p.city, p.province].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</span>
                {note && <span className="meta danger" style={{ display: "block" }}>{note}</span>}
              </div>
              <div style={{ textAlign: "right" }}><b>{priceLine(p)}</b><span className="meta">{p.listing_status}</span></div>
            </Link>
          );
        })}
        {!props?.length && <p className="empty">{filtered ? "No properties match these filters." : "No properties yet. Add a listing to start matching it with buyers."}</p>}
      </section>
    </div>
  );
}

export const metadata = { title: "Properties" };
