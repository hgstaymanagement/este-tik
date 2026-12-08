export const php = (n: number | null | undefined) => (n == null ? "" : "₱" + Number(n).toLocaleString("en-PH"));
// Strip characters that could break a PostgREST or() filter, then cap the length.
export const cleanQuery = (q: string) => q.replace(/[^\p{L}\p{N} @.+\-]/gu, "").trim().slice(0, 60);
export function priceLine(p: { transaction_type: string; sale_price: number | null; monthly_rent: number | null }) {
  const parts = [];
  if (p.sale_price != null && p.transaction_type !== "For Lease") parts.push(php(p.sale_price));
  if (p.monthly_rent != null && p.transaction_type !== "For Sale") parts.push(php(p.monthly_rent) + "/month");
  return parts.join(" · ") || "Price not set";
}
