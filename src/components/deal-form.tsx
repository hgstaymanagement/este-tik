"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import type { DealState } from "@/app/(dashboard)/deals/actions";
import { PIPELINE_LABEL, PIPELINES, stagesFor } from "@/lib/constants";
import { Field, Select, TextArea } from "./form";

type Row = Record<string, string | number | null>;
type Props = {
  action: (s: DealState, fd: FormData) => Promise<DealState>;
  mode: "create" | "edit"; deal?: Row | null;
  contacts?: { id: string; full_name: string }[];
  properties?: { id: string; title: string; transaction_type: string }[];
  initial?: { contact?: string; property?: string; pipeline?: string };
  closed?: boolean;
};

export function DealForm({ action, mode, deal, contacts = [], properties = [], initial = {}, closed }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const v = (k: string) => (state?.values?.[k] as string | undefined) ?? deal?.[k] ?? "";
  const [pipeline, setPipeline] = useState<string>(String(v("pipeline") || initial.pipeline || "sales"));
  const stages = stagesFor(pipeline);
  return (
    <form action={run} className="tile page">
      {mode === "create" && (
        <>
          <div className="cols">
            <label>Contact
              <select name="contact_id" defaultValue={v("contact_id") || initial.contact || ""} required>
                <option value="" disabled>Choose a contact</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
              </select>
            </label>
            <label>Property
              <select name="property_id" defaultValue={v("property_id") || initial.property || ""} required>
                <option value="" disabled>Choose a property</option>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.transaction_type})</option>)}
              </select>
            </label>
          </div>
          <div className="cols">
            <label>Pipeline
              <select name="pipeline" value={pipeline} onChange={(e) => setPipeline(e.target.value)}>
                {PIPELINES.map((p) => <option key={p} value={p}>{PIPELINE_LABEL[p]}</option>)}
              </select>
            </label>
            <Select key={pipeline} label="Starting stage" name="stage" options={stages} defaultValue={stages[0]} />
          </div>
        </>
      )}
      <div className="cols">
        <Field label={pipeline === "lease" ? "Monthly rent (₱)" : "Deal amount (₱)"} name="deal_amount" type="number" step="any" inputMode="decimal" defaultValue={v("deal_amount")} />
        <Field label="Expected closing date" name="expected_closing" type="date" defaultValue={v("expected_closing")} />
        <Field label="Commission rate (%)" name="commission_rate" type="number" step="any" inputMode="decimal" defaultValue={v("commission_rate")} />
        <Field label="Expected commission (₱)" name="expected_commission" type="number" step="any" inputMode="decimal" defaultValue={v("expected_commission")} />
      </div>
      <p className="sub" style={{ margin: 0 }}>Leave the expected commission empty to calculate it from the amount and rate.</p>
      {mode === "edit" && (
        <div className="cols">
          <Field label="Actual commission (₱)" name="actual_commission" type="number" step="any" inputMode="decimal" defaultValue={v("actual_commission")} />
          {closed && <Field label="Actual closing date" name="actual_closing" type="date" defaultValue={v("actual_closing")} />}
        </div>
      )}
      <TextArea label="Notes" name="notes" defaultValue={v("notes")} />
      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      <div className="inline">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : mode === "create" ? "Create deal" : "Save deal"}</button>
        <Link className="btn quiet" href="/deals">Cancel</Link>
      </div>
    </form>
  );
}
