// CSV writer for Excel and Google Sheets. No imports so it is easy to test.
const SAFE_NUMERIC = /^[+-]?[\d\s().-]+$/; // phone numbers and plain numbers are harmless

/** Neutralises spreadsheet formula injection: a text cell starting with = + - @ tab or CR gets a leading apostrophe. */
export function safeCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  let s = Array.isArray(v) ? v.join("; ") : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !SAFE_NUMERIC.test(s)) s = "'" + s;
  return s;
}
const quote = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Rows to CSV text with a UTF-8 BOM (so Excel shows names and the peso sign correctly) and CRLF line endings. */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((r) => r.map((c) => quote(safeCell(c))).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
