import { toCsv } from "./csv.ts";

type Row = Record<string, unknown>;
type Def = { select: string; file: string; columns: [string, (r: Row) => unknown][] };
const get = (o: unknown, k: string) => (o && typeof o === "object" ? (o as Row)[k] : undefined);
const col = (k: string): [string, (r: Row) => unknown] => [k, (r) => r[k]];
const many = (rel: string, k: string) => (r: Row) => ((r[rel] as Row[] | undefined) ?? []).map((x) => get(x, k)).join("; ");

export const EXPORTS: Record<string, Def> = {
  contacts: {
    file: "contacts", select: "*, contact_roles(role)",
    columns: [col("full_name"), ["roles", many("contact_roles", "role")], col("status"), col("phone"), col("email"), col("whatsapp"), col("viber"), col("telegram"),
      col("messenger_url"), col("facebook_url"), col("company"), col("address"), col("lead_source"), col("notes"), col("created_at"), col("archived_at")],
  },
  properties: {
    file: "properties", select: "*, property_owners(contacts(full_name))",
    columns: [col("listing_ref"), col("title"), col("category"), col("transaction_type"), col("listing_status"), col("sale_price"), col("monthly_rent"), col("price_negotiable"),
      col("address"), col("barangay"), col("city"), col("province"), col("neighborhood"), col("lot_area_sqm"), col("floor_area_sqm"), col("bedrooms"), col("bathrooms"),
      col("parking_slots"), col("furnishing"), col("amenities"), col("inclusions"), col("description"), col("authorization_ref"), col("authorization_start"),
      col("authorization_expiry"), ["owners", (r) => ((r.property_owners as Row[] | undefined) ?? []).map((o) => get(o.contacts, "full_name")).join("; ")],
      ["details", (r) => (Object.keys((r.attributes as object) ?? {}).length ? JSON.stringify(r.attributes) : "")], col("notes"), col("created_at"), col("archived_at")],
  },
  requirements: {
    file: "requirements", select: "*, contacts(full_name), requirement_locations(location)",
    columns: [col("reference"), ["client", (r) => get(r.contacts, "full_name")], col("transaction_type"), col("category"), col("status"), col("budget_min"), col("budget_max"),
      ["locations", many("requirement_locations", "location")], col("lot_min"), col("lot_max"), col("floor_min"), col("floor_max"), col("bedrooms"), col("bathrooms"),
      col("parking_required"), col("furnishing"), col("required_features"), col("preferred_features"), col("timeline"), col("timeline_notes"), col("notes"), col("created_at")],
  },
  "follow-ups": {
    file: "follow_ups", select: "*, contacts(full_name), properties(title)",
    columns: [["contact", (r) => get(r.contacts, "full_name")], col("title"), col("due_at"), col("status"), col("priority"), col("method"),
      ["property", (r) => get(r.properties, "title")], col("rescheduled_count"), col("completed_at"), col("notes"), col("created_at")],
  },
  deals: {
    file: "deals", select: "*, contacts(full_name), deal_properties(properties(title))",
    columns: [col("reference"), ["contact", (r) => get(r.contacts, "full_name")],
      ["property", (r) => get(get(((r.deal_properties as Row[] | undefined) ?? [])[0], "properties"), "title")], col("pipeline"), col("stage"), col("deal_amount"),
      col("expected_closing"), col("actual_closing"), col("commission_rate"), col("expected_commission"), col("actual_commission"), col("notes"), col("created_at"), col("archived_at")],
  },
};

export const csvFor = (def: Def, rows: Row[]) => toCsv(def.columns.map(([h]) => h), rows.map((r) => def.columns.map(([, f]) => f(r))));

/** Parents before children, so a restore never violates a foreign key. */
export const BACKUP_TABLES = [
  "contacts", "properties", "contact_roles", "property_owners", "requirements", "requirement_locations", "property_matches", "deals", "deal_properties",
  "deal_stage_history", "follow_ups", "activities", "viewings", "documents", "tags", "contact_tags", "property_tags", "audit_events",
] as const;

/** Link tables have no id column; sort them by their composite key so paging is stable. */
export const ORDER_BY: Record<string, string[]> = {
  contact_roles: ["contact_id", "role"], property_owners: ["property_id", "contact_id"], deal_properties: ["deal_id", "property_id"],
  contact_tags: ["contact_id", "tag_id"], property_tags: ["property_id", "tag_id"],
};
