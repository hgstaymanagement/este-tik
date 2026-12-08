import type { SupabaseClient } from "@supabase/supabase-js";
import { MIN_SUGGEST, evaluate, type Prop, type Req, type Result } from "./matching";

const OPEN = ["Available", "Reserved", "Under Negotiation"]; // listings that can still be offered
type Row = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v ? v : null);
const n = (v: unknown) => (v == null || v === "" ? null : Number(v));
const arr = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);

export const toProp = (r: Row): Prop => ({
  title: String(r.title), transaction_type: String(r.transaction_type), category: String(r.category),
  city: s(r.city), province: s(r.province), barangay: s(r.barangay), neighborhood: s(r.neighborhood), address: s(r.address),
  sale_price: n(r.sale_price), monthly_rent: n(r.monthly_rent), price_negotiable: Boolean(r.price_negotiable),
  lot_area_sqm: n(r.lot_area_sqm), floor_area_sqm: n(r.floor_area_sqm),
  bedrooms: n(r.bedrooms), bathrooms: n(r.bathrooms), parking_slots: n(r.parking_slots), furnishing: s(r.furnishing),
  amenities: arr(r.amenities), inclusions: s(r.inclusions), description: s(r.description),
  attributes: Object.fromEntries(Object.entries((r.attributes as Record<string, unknown>) ?? {}).map(([k, v]) => [k, String(v)])),
});
export const toReq = (r: Row, locations: string[]): Req => ({
  transaction_type: r.transaction_type as Req["transaction_type"], category: s(r.category),
  budget_min: n(r.budget_min), budget_max: n(r.budget_max), lot_min: n(r.lot_min), lot_max: n(r.lot_max),
  floor_min: n(r.floor_min), floor_max: n(r.floor_max), bedrooms: n(r.bedrooms), bathrooms: n(r.bathrooms),
  parking_required: n(r.parking_required), furnishing: s(r.furnishing),
  required_features: arr(r.required_features), preferred_features: arr(r.preferred_features), locations,
});

const payload = (res: Result) => ({
  score: res.score, quality_label: res.label, matched_criteria: res.matched, unmet_mandatory: res.unmet,
  conflicting_criteria: res.conflicts, unknown_criteria: res.unknown, score_breakdown: res.breakdown,
});

type Pair = { requirement_id: string; property_id: string; res: Result };

/**
 * Brings stored matches in line with fresh results for one requirement or one property.
 * Agent decisions (accepted, dismissed, sent, manual) are never reset; only scores are refreshed.
 * Untouched automatic suggestions that no longer qualify are removed.
 */
async function reconcile(sb: SupabaseClient, scope: "requirement_id" | "property_id", id: string, pairs: Pair[]) {
  const { data: existing } = await sb.from("property_matches").select("id,requirement_id,property_id,status,source").eq(scope, id);
  const byKey = new Map((existing ?? []).map((e) => [`${e.requirement_id}:${e.property_id}`, e]));
  const qualifies = (p: Pair) => !p.res.excluded && p.res.score >= MIN_SUGGEST;
  const keep = new Set<string>();
  const inserts: Row[] = [];
  const updates: PromiseLike<unknown>[] = [];
  for (const p of pairs) {
    const key = `${p.requirement_id}:${p.property_id}`;
    const found = byKey.get(key);
    if (found) { keep.add(key); updates.push(sb.from("property_matches").update(payload(p.res)).eq("id", found.id)); }
    else if (qualifies(p)) { keep.add(key); inserts.push({ requirement_id: p.requirement_id, property_id: p.property_id, source: "auto", status: "suggested", ...payload(p.res) }); }
  }
  const stale = (existing ?? []).filter((e) => e.status === "suggested" && e.source === "auto" && !(keep.has(`${e.requirement_id}:${e.property_id}`) && qualifies(pairs.find((p) => p.property_id === e.property_id && p.requirement_id === e.requirement_id)!)));
  if (inserts.length) await sb.from("property_matches").insert(inserts);
  await Promise.all(updates);
  if (stale.length) await sb.from("property_matches").delete().in("id", stale.map((e) => e.id));
}

export async function syncRequirement(sb: SupabaseClient, requirementId: string) {
  const { data: r } = await sb.from("requirements").select("*").eq("id", requirementId).maybeSingle();
  if (!r) return;
  if (r.status !== "Active") {
    await sb.from("property_matches").delete().eq("requirement_id", requirementId).eq("status", "suggested").eq("source", "auto");
    return;
  }
  const [{ data: locs }, { data: props }] = await Promise.all([
    sb.from("requirement_locations").select("location").eq("requirement_id", requirementId),
    sb.from("properties").select("*").is("archived_at", null).in("listing_status", OPEN).limit(1000),
  ]);
  const req = toReq(r, (locs ?? []).map((l) => l.location));
  await reconcile(sb, "requirement_id", requirementId, (props ?? []).map((p) => ({ requirement_id: requirementId, property_id: p.id, res: evaluate(req, toProp(p)) })));
}

export async function syncProperty(sb: SupabaseClient, propertyId: string) {
  const { data: p } = await sb.from("properties").select("*").eq("id", propertyId).maybeSingle();
  if (!p) return;
  if (p.archived_at || !OPEN.includes(p.listing_status)) {
    await sb.from("property_matches").delete().eq("property_id", propertyId).eq("status", "suggested").eq("source", "auto");
    return;
  }
  const [{ data: reqs }, { data: locs }] = await Promise.all([
    sb.from("requirements").select("*").eq("status", "Active").limit(1000),
    sb.from("requirement_locations").select("requirement_id,location").limit(5000),
  ]);
  const prop = toProp(p);
  await reconcile(sb, "property_id", propertyId, (reqs ?? []).map((r) => ({
    requirement_id: r.id, property_id: propertyId,
    res: evaluate(toReq(r, (locs ?? []).filter((l) => l.requirement_id === r.id).map((l) => l.location)), prop),
  })));
}

export async function evaluatePair(sb: SupabaseClient, requirementId: string, propertyId: string) {
  const [{ data: r }, { data: p }, { data: locs }] = await Promise.all([
    sb.from("requirements").select("*").eq("id", requirementId).maybeSingle(),
    sb.from("properties").select("*").eq("id", propertyId).maybeSingle(),
    sb.from("requirement_locations").select("location").eq("requirement_id", requirementId),
  ]);
  if (!r || !p) return null;
  return evaluate(toReq(r, (locs ?? []).map((l) => l.location)), toProp(p));
}
export { payload as matchPayload };
