"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { FuState } from "@/app/(dashboard)/follow-ups/actions";
import { ACTIVITY_CHANNELS, PRIORITIES } from "@/lib/constants";
import { Field, Select, TextArea } from "./form";

type Props = {
  action: (s: FuState, fd: FormData) => Promise<FuState>;
  contacts: { id: string; full_name: string }[];
  properties: { id: string; title: string }[];
  requirements: { id: string; reference: string; name: string }[];
  initial: Record<string, string | null>;
  returnTo?: string;
};

export function FollowUpForm({ action, contacts, properties, requirements, initial, returnTo = "/follow-ups" }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const v = (k: string) => (state?.values?.[k] as string | undefined) ?? initial[k] ?? "";
  return (
    <form action={run} className="tile page">
      <input type="hidden" name="return" value={returnTo} />
      <div className="cols">
        <label>Contact
          <select name="contact_id" defaultValue={v("contact_id")} required>
            <option value="" disabled>Choose a contact</option>
            {contacts.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
          </select>
        </label>
        <Field label="What needs to happen" name="title" defaultValue={v("title")} required placeholder="Send floor plan, confirm viewing…" />
      </div>
      <div className="cols">
        <Field label="Due date (Manila)" name="due_date" type="date" defaultValue={v("due_date")} required />
        <Field label="Due time (Manila)" name="due_time" type="time" defaultValue={v("due_time") || "09:00"} required />
        <Select label="How" name="method" options={ACTIVITY_CHANNELS} blank="Not set" defaultValue={v("method")} />
        <Select label="Priority" name="priority" options={PRIORITIES} defaultValue={v("priority") || "Normal"} />
      </div>
      <div className="cols">
        <label>Related property (optional)
          <select name="property_id" defaultValue={v("property_id")}><option value="">None</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
        </label>
        <label>Related requirement (optional)
          <select name="requirement_id" defaultValue={v("requirement_id")}><option value="">None</option>{requirements.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.reference}</option>)}</select>
        </label>
      </div>
      <TextArea label="Notes" name="notes" defaultValue={v("notes")} />
      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      <div className="inline">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save follow-up"}</button>
        <Link className="btn quiet" href={returnTo}>Cancel</Link>
      </div>
    </form>
  );
}
