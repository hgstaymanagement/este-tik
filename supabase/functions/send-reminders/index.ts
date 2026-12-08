import { createClient } from "npm:@supabase/supabase-js@2";

// Sends queued email notifications through Resend and records the outcome of every attempt.
// Triggered by pg_cron (see migration 5). It only reads rows already queued for the account owner,
// so a stray call cannot choose a recipient or a message.
const MAX_ATTEMPTS = 3;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

Deno.serve(async () => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("REMINDER_FROM") ?? "Estate-Tik <onboarding@resend.dev>";
  const site = Deno.env.get("SITE_URL");

  const { data: rows, error } = await sb
    .from("notifications")
    .select("id,recipient,title,body,attempts")
    .eq("channel", "email")
    .or(`status.eq.pending,and(status.eq.failed,attempts.lt.${MAX_ATTEMPTS})`)
    .order("created_at")
    .limit(20);
  if (error) return Response.json({ ok: false, error: "queue read failed" }, { status: 500 });

  let sent = 0, failed = 0, waiting = 0;
  for (const r of rows ?? []) {
    if (!apiKey) {
      await sb.from("notifications").update({ error: "Email provider is not configured (RESEND_API_KEY is missing)." }).eq("id", r.id);
      waiting++;
      continue;
    }
    if (!r.recipient) {
      await sb.from("notifications").update({ status: "failed", attempts: MAX_ATTEMPTS, error: "No recipient address." }).eq("id", r.id);
      failed++;
      continue;
    }
    try {
      const footer = site ? `\n\nOpen Estate-Tik: ${site}/follow-ups` : "";
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": r.id },
        body: JSON.stringify({
          from, to: [r.recipient], subject: r.title,
          text: (r.body ?? "") + footer,
          html: `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;white-space:pre-wrap;line-height:1.5">${esc((r.body ?? "") + footer)}</div>`,
        }),
      });
      if (!res.ok) throw new Error(`Email provider answered ${res.status}: ${(await res.text()).slice(0, 160)}`);
      await sb.from("notifications").update({ status: "sent", sent_at: new Date().toISOString(), error: null, attempts: r.attempts + 1 }).eq("id", r.id);
      sent++;
    } catch (e) {
      await sb.from("notifications").update({ status: "failed", attempts: r.attempts + 1, error: String((e as Error).message).slice(0, 300) }).eq("id", r.id);
      failed++;
    }
  }
  return Response.json({ ok: true, sent, failed, waiting });
});
