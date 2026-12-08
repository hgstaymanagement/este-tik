import { SettingsForm } from "@/components/settings-form";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { queueTestEmail } from "./actions";

export default async function SettingsPage() {
  const sb = await createClient();
  const [{ data: p }, { count: stuck }] = await Promise.all([
    sb.from("profiles").select("daily_reminder_time,reminder_email,email,email_reminders_enabled").maybeSingle(),
    sb.from("notifications").select("id", { count: "exact", head: true }).eq("channel", "email").eq("status", "pending").not("error", "is", null),
  ]);
  return (
    <div className="page">
      <div className="pagehead"><h1>Settings</h1></div>
      {!!stuck && <p className="notice warn" role="alert">{stuck} reminder email{stuck === 1 ? " is" : "s are"} waiting because email sending is not set up yet. They will go out once the sender is configured (see the README).</p>}
      <section className="tile" aria-labelledby="h-tools">
        <h2 id="h-tools">Tools</h2>
        <div className="inline">
          <form action={queueTestEmail}><button className="btn quiet">Send a test email</button></form>
          <Link className="btn quiet" href="/export">Export your data</Link>
        </div>
        <p className="sub">The test email goes out within 15 minutes. Check its status on the Notifications page.</p>
      </section>
      <SettingsForm profile={p ?? { daily_reminder_time: "08:00", reminder_email: null, email: null, email_reminders_enabled: true }} />
    </div>
  );
}

export const metadata = { title: "Settings" };
