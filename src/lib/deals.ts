import { manilaToday } from "./dates.ts";

export const commissionFrom = (amount: number | null, rate: number | null) =>
  amount != null && rate != null ? Math.round(amount * rate) / 100 : null;

/** Why an open deal needs attention, or null. Stale = no stage change for a week. */
export function attention(d: { expected_closing: string | null }, lastChange: string | null, today = manilaToday()) {
  if (d.expected_closing && d.expected_closing < today) return "Expected closing date has passed";
  if (d.expected_closing) {
    const days = Math.round((new Date(d.expected_closing).getTime() - new Date(today).getTime()) / 864e5);
    if (days <= 7) return `Closing in ${days} day${days === 1 ? "" : "s"}`;
  }
  if (lastChange) {
    const idle = Math.floor((new Date(today).getTime() - new Date(manilaDay(lastChange)).getTime()) / 864e5);
    if (idle >= 7) return `No stage change for ${idle} days`;
  }
  return null;
}
const manilaDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date(iso));
