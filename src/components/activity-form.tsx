"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { ActState } from "@/app/(dashboard)/activities/actions";
import { ACTIVITY_CHANNELS, DIRECTIONS } from "@/lib/constants";
import { Field, Select, TextArea } from "./form";

type Props = {
  action: (s: ActState, fd: FormData) => Promise<ActState>;
  properties: { id: string; title: string }[];
  requirements: { id: string; reference: string }[];
  defaults: { date: string; time: string }; cancelHref: string; dealId?: string;
};

export function ActivityForm({ action, properties, requirements, defaults, cancelHref, dealId }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const v = (k: string, d = "") => (state?.values?.[k] as string | undefined) ?? d;
  return (
    <form action={run} className="tile page">
      {dealId && <input type="hidden" name="deal_id" value={dealId} />}
      <div className="cols">
        <Select label="Channel" name="channel" options={ACTIVITY_CHANNELS} defaultValue={v("channel", "WhatsApp")} />
        <label>Direction
          <select name="direction" defaultValue={v("direction", "outgoing")}>
            {DIRECTIONS.map((d) => <option key={d} value={d}>{d === "incoming" ? "Incoming (they contacted me)" : "Outgoing (I contacted them)"}</option>)}
          </select>
        </label>
        <Field label="Date (Manila)" name="occurred_date" type="date" defaultValue={v("occurred_date", defaults.date)} required />
        <Field label="Time (Manila)" name="occurred_time" type="time" defaultValue={v("occurred_time", defaults.time)} required />
      </div>
      <TextArea label="Summary of the conversation" name="summary" defaultValue={v("summary")} />
      <TextArea label="Important client feedback (optional)" name="feedback" defaultValue={v("feedback")} />
      <Field label="Next action (optional)" name="next_action" defaultValue={v("next_action")} placeholder="Send the lot plan by Friday" />
      <div className="cols">
        <label>Related property (optional)
          <select name="property_id" defaultValue={v("property_id")}><option value="">None</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
        </label>
        <label>Related requirement (optional)
          <select name="requirement_id" defaultValue={v("requirement_id")}><option value="">None</option>{requirements.map((r) => <option key={r.id} value={r.id}>{r.reference}</option>)}</select>
        </label>
      </div>
      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      <div className="inline">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save entry"}</button>
        <Link className="btn quiet" href={cancelHref}>Cancel</Link>
      </div>
    </form>
  );
}
