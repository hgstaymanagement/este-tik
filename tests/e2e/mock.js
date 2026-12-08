// Minimal stand-in for Supabase (auth + PostgREST + storage) serving sample data, for browser tests only.
const http = require("http");
const now = Date.now(), H = 36e5;
const iso = (ms) => new Date(now + ms).toISOString();
const U = "b574914e-5f9d-4845-bb00-e50b6c1736fc";
const id = (p, n) => `${p}0000000-0000-4000-8000-00000000000${n}`;
const C = [1, 2, 3].map((n) => id("c", n)), P = [1, 2, 3].map((n) => id("a", n)), R = [1, 2].map((n) => id("e", n)), D = [1, 2].map((n) => id("d", n));
const contact = (n, name, status, phone) => ({ id: C[n], user_id: U, full_name: name, status, phone, email: `${name.split(" ")[0].toLowerCase()}@example.com`, whatsapp: null, viber: null, telegram: null, messenger_url: null, facebook_url: null, company: n === 1 ? "Villanueva Realty" : null, address: "Silang, Cavite", lead_source: ["Referral", "Facebook", "Walk-in"][n], notes: "Prefers weekday calls.", archived_at: null, created_at: iso(-(n + 1) * 24 * H), updated_at: iso(-n * H), contact_roles: [{ role: n === 1 ? "Property owner" : "Buyer" }] });
const prop = (n, title, tx, status, sale, rent) => ({ id: P[n], user_id: U, listing_ref: `ET-0000${n + 1}`, title, category: n === 1 ? "Condominium" : "House and Lot", transaction_type: tx, listing_status: status, sale_price: sale, monthly_rent: rent, price_negotiable: n === 0, city: ["Silang", "Makati", "Tagaytay"][n], province: ["Cavite", "Metro Manila", "Cavite"][n], barangay: null, neighborhood: null, address: "Sample Street", lot_area_sqm: 200, floor_area_sqm: 150, bedrooms: 3, bathrooms: 2, parking_slots: 2, furnishing: null, amenities: ["Gated community"], inclusions: null, description: "A well kept home near schools and transport.", authorization_ref: "AUTH-22", authorization_start: "2026-06-01", authorization_expiry: n === 0 ? iso(10 * 24 * H).slice(0, 10) : "2027-06-01", attributes: n === 1 ? { building: "Tower A", unit_number: "12F" } : {}, notes: null, archived_at: null, created_at: iso(-n * 24 * H), updated_at: iso(-n * H) });
const fu = (n, title, due, ci) => ({ id: id("f", n), user_id: U, contact_id: C[ci], property_id: P[0], requirement_id: R[0], deal_id: null, title, due_at: iso(due), method: ["Viber", "Phone call", "WhatsApp", "Email", "Phone call"][n], priority: n === 0 ? "High" : "Normal", status: "pending", notes: "Bring the floor plan.", rescheduled_count: n === 1 ? 1 : 0, completed_at: null, created_at: iso(-48 * H), updated_at: iso(-H), contacts: { id: C[ci], full_name: contact(ci, ["Maria Santos", "Ramon Villanueva", "Liza Fernandez"][ci], "", "").full_name }, properties: { id: P[0], title: "3BR House and Lot, Silang" }, requirements: { id: R[0], reference: "RQ-00001" } });
const crit = { matched_criteria: ["Location: matches Silang", "Budget: ₱6,850,000 is within budget"], unmet_mandatory: [], conflicting_criteria: ["Furnishing: wants Fully furnished, listing is Unfurnished"], unknown_criteria: ["Required, but not listed: Pet-friendly"], score_breakdown: { location: { earned: 30, weight: 30, applicable: true }, budget: { earned: 25, weight: 25, applicable: true } } };
const T = {
  profiles: [{ id: U, email: "agent@example.com", reminder_email: null, daily_reminder_time: "08:00:00", email_reminders_enabled: true }],
  contacts: [contact(0, "Maria Santos", "Active", "0917 555 0101"), contact(1, "Ramon Villanueva", "Qualified", "0918 555 0102"), contact(2, "Liza Fernandez", "New", "0925 555 0103")],
  contact_roles: [{ role: "Buyer", contact_id: C[0] }],
  properties: [prop(0, "3BR House and Lot, Silang", "For Sale", "Available", 6850000, null), prop(1, "Studio Condo, Makati", "For Lease", "Available", null, 28000), prop(2, "Beachfront Lot, Tagaytay", "For Sale", "Under Negotiation", 12400000, null)],
  property_owners: [{ contact_id: C[1], property_id: P[0], properties: { id: P[0], title: "3BR House and Lot, Silang", listing_ref: "ET-00001", listing_status: "Available" }, contacts: { id: C[1], full_name: "Ramon Villanueva", phone: "0918 555 0102" } }],
  requirements: [{ id: R[0], user_id: U, contact_id: C[0], reference: "RQ-00001", transaction_type: "Buy", category: "House and Lot", status: "Active", budget_min: null, budget_max: 8000000, lot_min: null, lot_max: null, floor_min: null, floor_max: null, bedrooms: 3, bathrooms: null, parking_required: null, furnishing: "Fully furnished", required_features: ["Pet-friendly"], preferred_features: ["Gated community"], timeline: "Within 3 months", timeline_notes: null, notes: "Relocating from Manila.", created_at: iso(-3 * 24 * H), contacts: { id: C[0], full_name: "Maria Santos" } }],
  requirement_locations: [{ requirement_id: R[0], location: "Silang" }],
  property_matches: [{ id: id("b", 1), requirement_id: R[0], property_id: P[0], score: 86, quality_label: "Check required features", status: "suggested", source: "auto", sent_at: null, ...crit, properties: { id: P[0], title: "3BR House and Lot, Silang", listing_status: "Available", transaction_type: "For Sale", sale_price: 6850000, monthly_rent: null, city: "Silang", province: "Cavite" }, requirements: { id: R[0], reference: "RQ-00001", transaction_type: "Buy", contacts: { id: C[0], full_name: "Maria Santos" } } }],
  follow_ups: [fu(0, "Send Tagaytay lot options", -27 * H, 0), fu(1, "Confirm budget", -3 * H, 1), fu(2, "Schedule condo viewing", 0.5 * H, 2), fu(3, "Follow up after viewing", 1.5 * H, 0), fu(4, "Renew listing authorization", 70 * H, 1)],
  activities: [{ id: id("9", 1), contact_id: C[0], channel: "Viber", direction: "outgoing", occurred_at: iso(-6 * H), summary: "Shared floor plan, asked about financing", feedback: "Prefers a gated area", next_action: "Send lot plan", deal_id: D[0], contacts: { id: C[0], full_name: "Maria Santos" } }],
  deals: [0, 1].map((n) => ({ id: D[n], user_id: U, contact_id: C[n], reference: `DL-0000${n + 3}`, pipeline: n ? "lease" : "sales", stage: n ? "Property Viewing" : "Offer / Negotiation", deal_amount: n ? 28000 : 6850000, expected_closing: iso((n ? 40 : 3) * 24 * H).slice(0, 10), actual_closing: null, commission_rate: 3, expected_commission: n ? 840 : 205500, actual_commission: null, notes: null, archived_at: null, created_at: iso(-10 * 24 * H), updated_at: iso(-8 * 24 * H), contacts: { id: C[n], full_name: ["Maria Santos", "Ramon Villanueva"][n], phone: "0917 555 0101" }, deal_properties: [{ properties: { id: P[n], title: ["3BR House and Lot, Silang", "Studio Condo, Makati"][n], listing_ref: `ET-0000${n + 1}`, property_owners: [{ contacts: { id: C[1], full_name: "Ramon Villanueva" } }] } }] })),
  deal_stage_history: [{ id: id("8", 1), deal_id: D[0], from_stage: "Property Viewing", to_stage: "Offer / Negotiation", note: "Offer of ₱6.5M submitted", changed_at: iso(-8 * 24 * H) }, { id: id("8", 2), deal_id: D[0], from_stage: null, to_stage: "Property Viewing", note: null, changed_at: iso(-10 * 24 * H) }],
  viewings: [{ id: id("7", 1), user_id: U, contact_id: C[2], property_id: P[1], deal_id: D[1], scheduled_at: iso(26 * H), status: "scheduled", notes: "Meet at the lobby", feedback: null, contacts: { id: C[2], full_name: "Liza Fernandez" }, properties: { id: P[1], title: "Studio Condo, Makati" } }],
  documents: [],
  notifications: [{ id: id("6", 1), channel: "in_app", status: "sent", kind: "overdue", title: "Overdue: Send Tagaytay lot options", body: "Maria Santos was due Tue 25 Nov, 9:00 AM", follow_up_id: id("f", 0), created_at: iso(-2 * H), sent_at: iso(-2 * H), error: null, attempts: 0 }, { id: id("6", 2), channel: "email", status: "pending", kind: "digest", title: "Estate-Tik: 2 overdue, 2 due today", body: "x", follow_up_id: null, created_at: iso(-1 * H), sent_at: null, error: "Email provider is not configured (RESEND_API_KEY is missing).", attempts: 0 }],
  deal_properties: [], tags: [], contact_tags: [], property_tags: [],
  audit_events: [{ id: id("5", 1), action: "export_contacts", detail: "3 rows", created_at: iso(-H) }],
};
const cmp = (a, b) => (typeof a === "number" || typeof b === "number" ? Number(a) - Number(b) : String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
function filter(rows, params) {
  return rows.filter((r) => [...params].every(([k, v]) => {
    if (["select", "order", "limit", "offset", "or"].includes(k) || k.includes(".")) return true;
    const m = /^(not\.)?(eq|neq|lt|lte|gt|gte|is|in)\.(.*)$/.exec(v); if (!m) return true;
    const [, neg, op, val] = m; const x = r[k]; let ok;
    if (op === "is") ok = val === "null" ? x == null : x != null;
    else if (op === "in") ok = val.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/"/g, "")).includes(String(x));
    else if (x == null) ok = false;
    else { const c = cmp(x, val); ok = { eq: c === 0, neq: c !== 0, lt: c < 0, lte: c <= 0, gt: c > 0, gte: c >= 0 }[op]; }
    return neg ? !ok : ok;
  }));
}
function handle(req, res) {
  const u = new URL(req.url, "http://x"); const send = (code, body, h = {}) => { res.writeHead(code, { "Content-Type": "application/json", ...h }); res.end(body === undefined ? "" : JSON.stringify(body)); };
  if (u.pathname === "/auth/v1/token") {
    const exp = Math.floor(now / 1000) + 3600, b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const user = { id: U, aud: "authenticated", role: "authenticated", email: "agent@example.com", app_metadata: {}, user_metadata: {}, created_at: iso(-99 * H) };
    return send(200, { access_token: `${b({ alg: "HS256", typ: "JWT" })}.${b({ sub: U, exp, role: "authenticated", aud: "authenticated" })}.sig`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user });
  }
  if (u.pathname === "/auth/v1/user") return send(200, { id: U, aud: "authenticated", role: "authenticated", email: "agent@example.com", app_metadata: {}, user_metadata: {}, created_at: iso(-99 * H) });
  if (u.pathname.startsWith("/storage/v1/object/sign")) return send(200, []);
  if (u.pathname.startsWith("/rest/v1/rpc/")) return send(200, null);
  const m = /^\/rest\/v1\/([a-z_]+)$/.exec(u.pathname);
  if (!m || !T[m[1]]) return send(404, { message: "not found" });
  if (req.method !== "GET" && req.method !== "HEAD") return send(201, []);
  const NO_ID = ["contact_roles", "property_owners", "deal_properties", "contact_tags", "property_tags"];
  if ((u.searchParams.get("order") || "").startsWith("id") && NO_ID.includes(m[1])) return send(400, { message: `column ${m[1]}.id does not exist` });
  const rows = filter(T[m[1]], u.searchParams); const range = rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0";
  if (req.method === "HEAD") return send(200, undefined, { "Content-Range": range });
  if ((req.headers.accept || "").includes("vnd.pgrst.object")) return rows.length ? send(200, rows[0]) : send(406, { message: "no rows" });
  send(200, rows, { "Content-Range": range });
}
// MOCK_DELAY (milliseconds) slows data and sign-in responses so loading indicators can be observed.
http.createServer((req, res) => {
  const slow = /^\/(rest|auth\/v1\/token)/.test(req.url) ? Number(process.env.MOCK_DELAY || 0) : 0;
  setTimeout(() => handle(req, res), slow);
}).listen(54321, "127.0.0.1", () => console.log("mock ready"));
