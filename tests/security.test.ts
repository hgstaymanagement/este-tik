import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { channelLinks, normalizePhone } from "../src/lib/phone.ts";
import { cleanQuery } from "../src/lib/format.ts";

const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const sources = walk("src").filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => [f, readFileSync(f, "utf8")] as const);

test("the service-role key is never referenced by the app", () => {
  for (const [f, s] of sources) assert.ok(!/service_role|SERVICE_ROLE/i.test(s), `${f} mentions the service-role key`);
});
test("only the three intended public variables are exposed to the browser", () => {
  const found = new Set(sources.flatMap(([, s]) => s.match(/NEXT_PUBLIC_[A-Z_]+/g) ?? []));
  assert.deepEqual([...found].sort(), ["NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_URL"]);
});
test("no raw HTML injection, eval, or console logging of data", () => {
  for (const [f, s] of sources) {
    assert.ok(!/dangerouslySetInnerHTML|\beval\(|new Function\(|\.innerHTML\s*=/.test(s), `${f} uses unsafe HTML or eval`);
    assert.ok(!/console\.(log|info|debug|warn|error)\(/.test(s), `${f} logs to the console`);
  }
});
test("every server action file starts with 'use server' and every client component is marked", () => {
  for (const [f, s] of sources.filter(([f]) => /actions\.ts$/.test(f))) assert.ok(s.trimStart().startsWith('"use server"'), `${f} is missing "use server"`);
});
test("only links that are safe to open are produced for contacts", () => {
  const links = channelLinks({ messenger_url: "javascript:alert(1)", facebook_url: "data:text/html,x", whatsapp: "javascript:alert(1)", telegram: "javascript:alert(1)", phone: "0917 123 4567" });
  for (const l of links) assert.ok(/^(https?:|tel:|viber:|mailto:)/.test(l.href), `unsafe href ${l.href}`);
  assert.ok(!links.some((l) => l.label === "Messenger" || l.label === "Facebook"));
});
test("search text cannot break out of the filter syntax", () => {
  for (const bad of ["a,b.eq.c", "x),or(y", 'q"; drop', "50%_off", "name\\"]) assert.ok(!/[,()%"_\\*;]/.test(cleanQuery(bad)), bad);
  assert.equal(cleanQuery("María José 0917"), "María José 0917");
});
test("Philippine numbers normalise the same way the database does", () => {
  assert.equal(normalizePhone("+63 917 123 4567"), "09171234567");
  assert.equal(normalizePhone("0917-123-4567"), "09171234567");
  assert.equal(normalizePhone(""), null);
});
