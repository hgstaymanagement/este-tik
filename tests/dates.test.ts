import assert from "node:assert/strict";
import { test } from "node:test";
import { authorizationNote, manilaParts, manilaToUtc } from "../src/lib/dates.ts";

test("Manila time converts to UTC (UTC+8, no daylight saving)", () => {
  assert.equal(manilaToUtc("2026-12-01", "09:00")?.toISOString(), "2026-12-01T01:00:00.000Z");
  assert.equal(manilaToUtc("2026-12-01", "00:30")?.toISOString(), "2026-11-30T16:30:00.000Z");
});
test("impossible dates and bad input are rejected", () => {
  assert.equal(manilaToUtc("2026-02-30", "09:00"), null);
  assert.equal(manilaToUtc("2026-13-01", "09:00"), null);
  assert.equal(manilaToUtc("2026-12-01", "9:00"), null);
  assert.equal(manilaToUtc("", ""), null);
});
test("UTC converts back to the Manila date and time, including across midnight", () => {
  assert.deepEqual(manilaParts("2026-11-30T16:30:00Z"), { date: "2026-12-01", time: "00:30" });
  assert.deepEqual(manilaParts("2026-12-01T15:59:00Z"), { date: "2026-12-01", time: "23:59" });
});
test("authorization notes", () => {
  assert.equal(authorizationNote(null), null);
  assert.equal(authorizationNote("2000-01-01"), "Authorization expired");
});
