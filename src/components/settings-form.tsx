"use client";
import { useActionState } from "react";
import { saveSettings } from "@/app/(dashboard)/settings/actions";
import { Field } from "./form";

type P = { daily_reminder_time: string; reminder_email: string | null; email: string | null; email_reminders_enabled: boolean };

export function SettingsForm({ profile }: { profile: P }) {
  const [state, run, pending] = useActionState(saveSettings, undefined);
  return (
    <form action={run} className="tile page">
      <label className="check"><input type="checkbox" name="email_reminders_enabled" defaultChecked={profile.email_reminders_enabled} />Email me a daily summary of overdue and due-today follow-ups</label>
      <div className="cols">
        <Field label="Daily reminder time (Manila)" name="daily_reminder_time" type="time" defaultValue={profile.daily_reminder_time.slice(0, 5)} required />
        <Field label="Send reminders to" name="reminder_email" type="email" defaultValue={profile.reminder_email} placeholder={profile.email ?? "your email"} />
      </div>
      <p className="sub" style={{ margin: 0 }}>The summary is created within three hours after this time and only when something is due. In-app notifications are always on.</p>
      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      {state?.saved && <p role="status" className="notice">Settings saved.</p>}
      <div><button className="btn" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button></div>
    </form>
  );
}
