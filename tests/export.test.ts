import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { safeCell, toCsv } from "../src/lib/csv.ts";
import { BACKUP_TABLES, EXPORTS, csvFor } from "../src/lib/export-defs.ts";

test("formula injection is neutralised, but phone numbers and plain numbers are left alone", () => {
  assert.equal(safeCell("=HYPERLINK(\"http://evil\")"), "'=HYPERLINK(\"http://evil\")");
  assert.equal(safeCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(safeCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(safeCell("-2+3+cmd"), "'-2+3+cmd");
  assert.equal(safeCell("+63 917 123 4567"), "+63 917 123 4567");
  assert.equal(safeCell("0917-123-4567"), "0917-123-4567");
  assert.equal(safeCell(-5), "-5");
  assert.equal(safeCell(null), "");
});
test("fields with commas, quotes and line breaks are quoted; output starts with a BOM and uses CRLF", () => {
  const out = toCsv(["a", "b"], [["x, y", 'say "hi"'], ["line\nbreak", "ok"]]);
  assert.ok(out.startsWith("\uFEFFa,b\r\n"));
  assert.ok(out.includes('"x, y","say ""hi"""'));
  assert.ok(out.includes('"line\nbreak",ok'));
});
test("arrays are joined and Filipino text and the peso sign survive", () => {
  assert.equal(safeCell(["pool", "gym"]), "pool; gym");
  assert.equal(toCsv(["n"], [["Peña ₱6,850,000"]]).includes("Peña ₱6,850,000"), true);
});
test("contact export joins roles and never includes user_id or computed columns", () => {
  const def = EXPORTS.contacts;
  const headers = def.columns.map(([h]) => h);
  assert.ok(!headers.includes("user_id") && !headers.includes("phone_normalized"));
  const csv = csvFor(def, [{ full_name: "Maria Santos", contact_roles: [{ role: "Buyer" }, { role: "Investor" }], status: "Active", phone: "+63 917 555 0101", notes: "=1+1" }]);
  assert.ok(csv.includes("Maria Santos,Buyer; Investor,Active,+63 917 555 0101"));
  assert.ok(csv.includes("'=1+1"));
});
test("deal export resolves the contact and property names", () => {
  const csv = csvFor(EXPORTS.deals, [{ reference: "DL-00003", contacts: { full_name: "Maria Santos" }, deal_properties: [{ properties: { title: "Silang house" } }], pipeline: "sales", stage: "Offer / Negotiation" }]);
  assert.ok(csv.includes("DL-00003,Maria Santos,Silang house,sales,Offer / Negotiation"));
});

// Foreign keys read from the live database (information_schema), child -> parent.
const FKS: [string, string][] = [["activities","contacts"],["activities","deals"],["activities","properties"],["activities","requirements"],["contact_roles","contacts"],["contact_tags","contacts"],["contact_tags","tags"],["deal_properties","deals"],["deal_properties","properties"],["deal_stage_history","deals"],["deals","contacts"],["documents","contacts"],["documents","deals"],["documents","properties"],["documents","requirements"],["follow_ups","contacts"],["follow_ups","deals"],["follow_ups","properties"],["follow_ups","requirements"],["property_matches","properties"],["property_matches","requirements"],["property_owners","contacts"],["property_owners","properties"],["property_tags","properties"],["property_tags","tags"],["requirement_locations","requirements"],["requirements","contacts"],["viewings","contacts"],["viewings","deals"],["viewings","properties"],["viewings","requirements"]];
test("backup table order puts every parent before its children", () => {
  const pos = new Map(BACKUP_TABLES.map((t, i) => [t as string, i]));
  for (const [child, parent] of FKS) {
    assert.ok(pos.has(child) && pos.has(parent), `${child} and ${parent} must both be in the backup`);
    assert.ok(pos.get(parent)! < pos.get(child)!, `${parent} must come before ${child}`);
  }
});
test("the restore script uses exactly the same table order as the backup", () => {
  const src = readFileSync(new URL("../scripts/restore-backup.mjs", import.meta.url), "utf8");
  const list = [...src.match(/const TABLE_ORDER = \[([\s\S]*?)\];/)![1].matchAll(/"([a-z_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(list, [...BACKUP_TABLES]);
});

import { ORDER_BY } from "../src/lib/export-defs.ts";
test("link tables without an id column are sorted by their composite key", () => {
  for (const t of ["contact_roles", "property_owners", "deal_properties", "contact_tags", "property_tags"]) assert.ok(ORDER_BY[t]?.length === 2, `${t} needs an explicit sort order`);
});
