/**
 * Estate-Tik matching engine. Pure functions only (no imports), so it runs in the app and in tests.
 *
 * SCORING RULES
 *  Weights: location 30, budget 25, category 15, area 10, rooms and parking 10, other preferences 10.
 *  A group is "applicable" only if the requirement states something for it. The score is
 *  earned / applicable weight, as a percentage, so blank requirement fields never help or hurt.
 *  - Missing data on the listing is UNKNOWN: it scores 0 for that check and is listed as unknown. It is never a match.
 *  - Hard requirements: transaction type, category, budget maximum (beyond 10%), minimum lot/floor area,
 *    bedrooms, bathrooms and parking. If the listing's data fails one, it is an UNMET MANDATORY item.
 *  - Required features are checked against the listing text; if not found they are "required, not listed"
 *    (unknown, label "Check required features"), never silently a pass or a failure.
 *  - Soft conflicts (slightly over budget, above a maximum area, furnishing, province-only location) lower the score
 *    and are listed as conflicts.
 *  - A listing with unmet mandatory items is never labelled better than "Has unmet requirements".
 */
export const WEIGHTS = { location: 30, budget: 25, category: 15, area: 10, rooms: 10, other: 10 } as const;
export const MIN_SUGGEST = 35;
export type Group = keyof typeof WEIGHTS;

export type Req = {
  transaction_type: "Buy" | "Lease"; category: string | null;
  budget_min: number | null; budget_max: number | null;
  lot_min: number | null; lot_max: number | null; floor_min: number | null; floor_max: number | null;
  bedrooms: number | null; bathrooms: number | null; parking_required: number | null;
  furnishing: string | null; required_features: string[]; preferred_features: string[]; locations: string[];
};
export type Prop = {
  title: string; transaction_type: string; category: string;
  city: string | null; province: string | null; barangay: string | null; neighborhood: string | null; address: string | null;
  sale_price: number | null; monthly_rent: number | null; price_negotiable: boolean;
  lot_area_sqm: number | null; floor_area_sqm: number | null;
  bedrooms: number | null; bathrooms: number | null; parking_slots: number | null; furnishing: string | null;
  amenities: string[]; inclusions: string | null; description: string | null; attributes: Record<string, string>;
};
export type Result = {
  score: number; label: string; excluded: string | null;
  matched: string[]; unmet: string[]; conflicts: string[]; unknown: string[];
  breakdown: Record<Group, { earned: number; weight: number; applicable: boolean }>;
};

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[-_]/g, " ").replace(/\s+/g, " ").trim();
const peso = (n: number) => "₱" + Math.round(n).toLocaleString("en-PH");
const RESIDENTIAL = ["Residential", "House and Lot", "Condominium", "Townhouse", "Apartment"];
const LAND = ["Vacant Land", "Agricultural"];
const related = (a: string, b: string) => (RESIDENTIAL.includes(a) && RESIDENTIAL.includes(b)) || (LAND.includes(a) && LAND.includes(b));

export function featureListed(feature: string, p: Prop) {
  const hay = norm([p.title, p.inclusions, p.description, ...p.amenities, ...Object.values(p.attributes)].join(" | "));
  return feature.split("/").map(norm).filter(Boolean).some((alt) => hay.includes(alt));
}

export function evaluate(r: Req, p: Prop): Result {
  const matched: string[] = [], unmet: string[] = [], conflicts: string[] = [], unknown: string[] = [];
  const g: Record<Group, number[]> = { location: [], budget: [], category: [], area: [], rooms: [], other: [] };
  let excluded: string | null = null;
  let needsCheck = false;

  // Transaction type
  const buy = r.transaction_type === "Buy";
  if (buy ? p.transaction_type === "For Lease" : p.transaction_type === "For Sale") {
    excluded = `Listed ${p.transaction_type.toLowerCase()}, but the client wants to ${buy ? "buy" : "lease"}`;
    unmet.push(`Transaction type: ${excluded}`);
  } else matched.push(`Transaction type: ${p.transaction_type.toLowerCase()}`);

  // Category
  if (r.category) {
    if (r.category === p.category) { g.category.push(1); matched.push(`Category: ${p.category}`); }
    else if (related(r.category, p.category)) { g.category.push(0.7); matched.push(`Category: ${p.category} (related to ${r.category})`); }
    else { g.category.push(0); conflicts.push(`Category: client wants ${r.category}, listing is ${p.category}`); excluded ??= "Different property category"; }
  }

  // Location
  if (r.locations.length) {
    const fine = [p.barangay, p.neighborhood, p.city, p.address].map(norm).filter((x) => x.length >= 3);
    const prov = norm(p.province);
    if (!fine.length && !prov) { g.location.push(0); unknown.push("Location: the listing has no location details"); }
    else {
      let best = 0, hit = "";
      for (const loc of r.locations) {
        const l = norm(loc);
        if (l.length < 3) continue;
        if (fine.some((f) => f.includes(l) || l.includes(f))) { best = 1; hit = loc; break; }
        if (prov && (prov.includes(l) || l.includes(prov)) && best < 0.5) { best = 0.5; hit = loc; }
      }
      g.location.push(best);
      if (best === 1) matched.push(`Location: matches ${hit}`);
      else if (best === 0.5) conflicts.push(`Location: only the province matches (${hit}), not the specific area`);
      else conflicts.push(`Location: outside the preferred areas (${r.locations.join(", ")})`);
    }
  }

  // Budget
  if (r.budget_min != null || r.budget_max != null) {
    const price = buy ? p.sale_price : p.monthly_rent;
    const unit = buy ? "" : "/month";
    if (price == null) { g.budget.push(0); unknown.push(`Budget: the listing has no ${buy ? "sale price" : "monthly rent"}`); }
    else if (r.budget_max != null && price > r.budget_max) {
      const over = (price - r.budget_max) / r.budget_max;
      if (over <= 0.1) {
        g.budget.push(0.4);
        conflicts.push(`Budget: ${peso(price)}${unit} is ${Math.round(over * 100)}% over the ${peso(r.budget_max)} maximum${p.price_negotiable ? " (price is negotiable)" : ""}`);
      } else { g.budget.push(0); unmet.push(`Budget: ${peso(price)}${unit} is above the ${peso(r.budget_max)} maximum`); }
    } else {
      g.budget.push(1);
      matched.push(`Budget: ${peso(price)}${unit} is within budget${r.budget_min != null && price < r.budget_min ? " (below the stated minimum)" : ""}`);
    }
  }

  // Area
  const range = (label: string, v: number | null, min: number | null, max: number | null) => {
    if (min == null && max == null) return;
    if (v == null) { g.area.push(0); unknown.push(`${label}: not listed`); return; }
    if (min != null) {
      if (v >= min) { g.area.push(1); matched.push(`${label}: ${v} sqm meets the ${min} sqm minimum`); }
      else { g.area.push(0); unmet.push(`${label}: ${v} sqm is below the ${min} sqm minimum`); }
    }
    if (max != null) {
      if (v <= max) { g.area.push(1); matched.push(`${label}: ${v} sqm is within the ${max} sqm maximum`); }
      else { g.area.push(0); conflicts.push(`${label}: ${v} sqm is above the ${max} sqm maximum`); }
    }
  };
  range("Lot area", p.lot_area_sqm, r.lot_min, r.lot_max);
  range("Floor area", p.floor_area_sqm, r.floor_min, r.floor_max);

  // Bedrooms, bathrooms, parking: minimums
  const atLeast = (label: string, need: number | null, have: number | null) => {
    if (need == null || need <= 0) return;
    if (have == null) { g.rooms.push(0); unknown.push(`${label}: not listed`); }
    else if (have >= need) { g.rooms.push(1); matched.push(`${label}: ${have} (needs ${need})`); }
    else { g.rooms.push(0); unmet.push(`${label}: ${have}, but ${need} required`); }
  };
  atLeast("Bedrooms", r.bedrooms, p.bedrooms);
  atLeast("Bathrooms", r.bathrooms, p.bathrooms);
  atLeast("Parking", r.parking_required, p.parking_slots);

  // Furnishing and features
  if (r.furnishing) {
    if (!p.furnishing) { g.other.push(0); unknown.push("Furnishing: not listed"); }
    else if (p.furnishing === r.furnishing) { g.other.push(1); matched.push(`Furnishing: ${p.furnishing}`); }
    else { g.other.push(0); conflicts.push(`Furnishing: wants ${r.furnishing}, listing is ${p.furnishing}`); }
  }
  for (const f of r.required_features) {
    if (featureListed(f, p)) { g.other.push(1); matched.push(`Required feature: ${f}`); }
    else { g.other.push(0); needsCheck = true; unknown.push(`Required, but not listed: ${f}`); }
  }
  for (const f of r.preferred_features) {
    if (featureListed(f, p)) { g.other.push(1); matched.push(`Preferred feature: ${f}`); }
    else { g.other.push(0); unknown.push(`Preferred, not listed: ${f}`); }
  }

  let earned = 0, total = 0;
  const breakdown = {} as Result["breakdown"];
  (Object.keys(WEIGHTS) as Group[]).forEach((k) => {
    const w = WEIGHTS[k];
    if (g[k].length) {
      const e = (g[k].reduce((a, b) => a + b, 0) / g[k].length) * w;
      earned += e; total += w;
      breakdown[k] = { earned: Math.round(e * 10) / 10, weight: w, applicable: true };
    } else breakdown[k] = { earned: 0, weight: w, applicable: false };
  });
  if (!total) unknown.push("The requirement has no criteria to compare yet");
  const score = total ? Math.round((earned / total) * 100) : 0;
  const label = excluded ? "Not compatible" : unmet.length ? "Has unmet requirements" : needsCheck ? "Check required features"
    : score >= 80 ? "Strong match" : score >= 60 ? "Good match" : score >= 40 ? "Partial match" : "Weak match";
  return { score, label, excluded, matched, unmet, conflicts, unknown, breakdown };
}
