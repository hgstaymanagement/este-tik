const TZ = "Asia/Manila"; // UTC+8, no daylight saving

export function manilaDayBounds(now = new Date()) {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
  const start = new Date(`${ymd}T00:00:00+08:00`);
  return { start, end: new Date(start.getTime() + 864e5) };
}
export const formatManila = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-PH", { timeZone: TZ, ...o }).format(new Date(iso));

export const manilaToday = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
export function authorizationNote(expiry: string | null) {
  if (!expiry) return null;
  const days = Math.round((new Date(expiry).getTime() - new Date(manilaToday()).getTime()) / 864e5);
  if (days < 0) return "Authorization expired";
  if (days <= 30) return `Authorization expires in ${days} day${days === 1 ? "" : "s"}`;
  return null;
}

const parts = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, ...o }).format(d);
/** Manila date and time (as typed in a form) to a UTC Date. Returns null for impossible dates such as 30 Feb. */
export function manilaToUtc(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00+08:00`);
  if (Number.isNaN(d.getTime()) || parts(d, {}) !== date) return null;
  return d;
}
/** UTC instant to Manila date and time strings for form inputs. */
export function manilaParts(when: string | Date = new Date()) {
  const d = new Date(when);
  return { date: parts(d, {}), time: new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d) };
}

export const manilaTomorrow = () => manilaParts(new Date(Date.now() + 864e5));
