import assert from "node:assert/strict";
import { test } from "node:test";
import { WEIGHTS, evaluate, type Prop, type Req } from "../src/lib/matching.ts";

const req = (o: Partial<Req> = {}): Req => ({
  transaction_type: "Buy", category: "House and Lot", budget_min: null, budget_max: 8_000_000,
  lot_min: null, lot_max: null, floor_min: null, floor_max: null, bedrooms: 3, bathrooms: null, parking_required: null,
  furnishing: null, required_features: [], preferred_features: [], locations: ["Silang"], ...o,
});
const prop = (o: Partial<Prop> = {}): Prop => ({
  title: "House in Silang", transaction_type: "For Sale", category: "House and Lot", city: "Silang", province: "Cavite",
  barangay: null, neighborhood: null, address: null, sale_price: 6_850_000, monthly_rent: null, price_negotiable: false,
  lot_area_sqm: 200, floor_area_sqm: 150, bedrooms: 3, bathrooms: 2, parking_slots: 2, furnishing: null,
  amenities: ["Gated community"], inclusions: null, description: null, attributes: {}, ...o,
});

test("weights add up to 100", () => assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b, 0), 100));

test("a clean match scores 100 and is labelled strong", () => {
  const r = evaluate(req(), prop());
  assert.equal(r.score, 100);
  assert.equal(r.label, "Strong match");
  assert.deepEqual(r.unmet, []);
});

test("buy requirements exclude lease-only listings, lease requirements exclude sale-only", () => {
  assert.ok(evaluate(req(), prop({ transaction_type: "For Lease" })).excluded);
  assert.ok(evaluate(req({ transaction_type: "Lease" }), prop({ transaction_type: "For Sale" })).excluded);
  assert.equal(evaluate(req(), prop({ transaction_type: "For Sale or Lease" })).excluded, null);
});

test("price far above budget is an unmet mandatory item and caps the label", () => {
  const r = evaluate(req(), prop({ sale_price: 12_000_000 }));
  assert.equal(r.unmet.length, 1);
  assert.equal(r.label, "Has unmet requirements");
});

test("price slightly over budget is a soft conflict, not a failure", () => {
  const r = evaluate(req(), prop({ sale_price: 8_400_000 }));
  assert.equal(r.unmet.length, 0);
  assert.equal(r.conflicts.length, 1);
});

test("missing data is unknown and never counts as a match", () => {
  const r = evaluate(req(), prop({ sale_price: null, bedrooms: null }));
  assert.equal(r.breakdown.budget.earned, 0);
  assert.equal(r.breakdown.rooms.earned, 0);
  assert.equal(r.unknown.length, 2);
  assert.ok(r.score < 100);
});

test("fewer bedrooms than required is unmet; more is fine", () => {
  assert.equal(evaluate(req({ bedrooms: 4 }), prop()).unmet.length, 1);
  assert.equal(evaluate(req({ bedrooms: 2 }), prop()).unmet.length, 0);
});

test("a required feature that is not listed is flagged for checking, not matched", () => {
  const r = evaluate(req({ required_features: ["Pet-friendly"] }), prop());
  assert.equal(r.label, "Check required features");
  assert.ok(r.unknown.some((u) => u.includes("Pet-friendly")));
  assert.equal(evaluate(req({ required_features: ["Gated community"] }), prop()).unmet.length, 0);
});

test("related residential categories still score, unrelated ones are excluded", () => {
  assert.equal(evaluate(req(), prop({ category: "Townhouse" })).excluded, null);
  assert.ok(evaluate(req(), prop({ category: "Commercial" })).excluded);
});

test("province-only location is a partial score with a conflict note", () => {
  const r = evaluate(req({ locations: ["Cavite"] }), prop({ city: "Dasmarinas" }));
  assert.equal(r.breakdown.location.earned, 15);
  assert.equal(r.conflicts.length, 1);
});

test("blank requirement fields are not applicable and do not drag the score down", () => {
  const r = evaluate(req({ budget_max: null, bedrooms: null, locations: [], category: null }), prop());
  assert.equal(r.breakdown.budget.applicable, false);
  assert.equal(r.score, 0);
  assert.ok(r.unknown[0].includes("no criteria"));
});
