// Mirrors public.normalize_phone() in the database so app and DB agree on duplicates.
export function normalizePhone(p?: string | null) {
  let d = (p ?? "").replace(/\D/g, "");
  if (d.startsWith("63")) d = "0" + d.slice(2);
  return d || null;
}
const intl = (p?: string | null) => {
  const n = normalizePhone(p);
  return n?.startsWith("0") ? "63" + n.slice(1) : n;
};
type C = { phone?: string | null; whatsapp?: string | null; viber?: string | null; telegram?: string | null; email?: string | null; messenger_url?: string | null; facebook_url?: string | null };
const web = (u?: string | null) => (u && /^https?:\/\//i.test(u) ? u : null);

export function channelLinks(c: C) {
  const out: { label: string; href: string }[] = [];
  const wa = web(c.whatsapp) ?? (intl(c.whatsapp ?? c.phone) ? `https://wa.me/${intl(c.whatsapp ?? c.phone)}` : null);
  if (wa) out.push({ label: "WhatsApp", href: wa });
  const vb = intl(c.viber ?? c.phone);
  if (vb) out.push({ label: "Viber", href: `viber://chat?number=%2B${vb}` });
  const tg = web(c.telegram) ?? (c.telegram && /^@?\w{4,}$/.test(c.telegram) ? `https://t.me/${c.telegram.replace(/^@/, "")}` : null);
  if (tg) out.push({ label: "Telegram", href: tg });
  if (web(c.messenger_url)) out.push({ label: "Messenger", href: c.messenger_url! });
  if (web(c.facebook_url)) out.push({ label: "Facebook", href: c.facebook_url! });
  if (c.phone) out.push({ label: "Call", href: `tel:${c.phone.replace(/[^\d+]/g, "")}` });
  if (c.email) out.push({ label: "Email", href: `mailto:${c.email}` });
  return out;
}
