import assert from "node:assert/strict";
import { test } from "node:test";
import { attention, commissionFrom } from "../src/lib/deals.ts";

test("commission is rate percent of amount, rounded to centavos", () => {
  assert.equal(commissionFrom(6_000_000, 3), 180_000);
  assert.equal(commissionFrom(1_234_567, 2.5), 30_864.18);
  assert.equal(commissionFrom(null, 3), null);
  assert.equal(commissionFrom(6_000_000, null), null);
});

test("a deal past its expected closing date needs attention", () => {
  assert.equal(attention({ expected_closing: "2026-12-01" }, "2026-12-05T00:00:00Z", "2026-12-10"), "Expected closing date has passed");
});
test("a deal closing within a week is flagged, one further out is not", () => {
  assert.equal(attention({ expected_closing: "2026-12-12" }, "2026-12-09T00:00:00Z", "2026-12-10"), "Closing in 2 days");
  assert.equal(attention({ expected_closing: "2027-02-01" }, "2026-12-09T00:00:00Z", "2026-12-10"), null);
});
test("a deal with no stage change for a week is stale", () => {
  assert.equal(attention({ expected_closing: null }, "2026-12-01T04:00:00Z", "2026-12-10"), "No stage change for 9 days");
  assert.equal(attention({ expected_closing: null }, "2026-12-08T04:00:00Z", "2026-12-10"), null);
});
