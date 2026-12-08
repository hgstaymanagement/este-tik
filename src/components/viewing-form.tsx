"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { ViewingState } from "@/app/(dashboard)/viewings/actions";
import { Field, TextArea } from "./form";

type Props = {
  action: (s: ViewingState, fd: FormData) => Promise<ViewingState>;
  contacts: { id: string; full_name: string }[]; properties: { id: string; title: string }[];
  requirements: { id: string; label: string }[]; deals: { id: string; label: string }[];
  initial: Record<string, string>;
};

export function ViewingForm({ action, contacts, properties, requirements, deals, initial }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const v = (k: string) => (state?.values?.[k] as string | undefined) ?? initial[k] ?? "";
  return (
    <form action={run} className="tile page">
      <div className="cols">
        <label>Who is viewing
          <select name="contact_id" defaultValue={v("contact_id")} required><option value="" disabled>Choose a contact</option>{contacts.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select>
        </label>
        <label>Property
          <select name="property_id" defaultValue={v("property_id")} required><option value="" disabled>Choose a property</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
        </label>
        <Field label="Date (Manila)" name="date" type="date" defaultValue={v("date")} required />
        <Field label="Time (Manila)" name="time" type="time" defaultValue={v("time") || "10:00"} required />
      </div>
      <div className="cols">
        <label>Requirement (optional)
          <select name="requirement_id" defaultValue={v("requirement_id")}><option value="">None</option>{requirements.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
        </label>
        <label>Deal (optional)
          <select name="deal_id" defaultValue={v("deal_id")}><option value="">None</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
        </label>
      </div>
      <TextArea label="Meeting point and notes" name="notes" defaultValue={v("notes")} />
      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      <div className="inline">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : "Schedule viewing"}</button>
        <Link className="btn quiet" href="/viewings">Cancel</Link>
      </div>
    </form>
  );
}
