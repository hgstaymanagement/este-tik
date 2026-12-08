"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { ReqState } from "@/app/(dashboard)/matching/actions";
import { CATEGORIES, FEATURE_TAGS, FURNISHING, REQ_STATUSES, REQ_TYPES, TIMELINES } from "@/lib/constants";
import { Field, Select, TextArea } from "./form";

type Row = Record<string, string | number | string[] | null>;
type Props = {
  action: (s: ReqState, fd: FormData) => Promise<ReqState>;
  contacts: { id: string; full_name: string }[];
  requirement?: Row | null; locations?: string[]; contactId?: string;
};

function Tags({ name, label, picked }: { name: string; label: string; picked: string[] }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="sub" style={{ marginTop: 0 }}>{label}</legend>
      <div className="checks">
        {FEATURE_TAGS.map((t) => (
          <label className="check" key={t}><input type="checkbox" name={name} value={t} defaultChecked={picked.includes(t)} />{t}</label>
        ))}
      </div>
    </fieldset>
  );
}

export function RequirementForm({ action, contacts, requirement, locations = [], contactId }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const v = (k: string) => (state?.values?.[k] as string | undefined) ?? (requirement?.[k] as string | number | null | undefined) ?? "";
  const list = (k: string) => (state?.values?.[k] as string[] | undefined) ?? (requirement?.[k] as string[] | undefined) ?? [];
  const custom = (k: string) => list(k).filter((f) => !(FEATURE_TAGS as readonly string[]).includes(f)).join(", ");
  const locText = (state?.values?.locations as string | undefined) ?? locations.join("\n");
  return (
    <form action={run} className="tile page">
      <div className="cols">
        <label>Client
          <select name="contact_id" defaultValue={v("contact_id") || contactId || ""} required>
            <option value="" disabled>Choose a contact</option>
            {contacts.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
          </select>
        </label>
        <Select label="They want to" name="transaction_type" options={REQ_TYPES} defaultValue={v("transaction_type") || "Buy"} />
        <Select label="Property category" name="category" options={CATEGORIES} blank="Any category" defaultValue={v("category")} />
        <Select label="Status" name="status" options={REQ_STATUSES} defaultValue={v("status") || "Active"} />
      </div>
      <div className="cols">
        <Field label="Minimum budget (₱)" name="budget_min" type="number" step="any" inputMode="decimal" defaultValue={v("budget_min")} />
        <Field label="Maximum budget (₱)" name="budget_max" type="number" step="any" inputMode="decimal" defaultValue={v("budget_max")} />
      </div>
      <TextArea label="Preferred locations (one per line)" name="locations" defaultValue={locText} />
      <div className="cols">
        <Field label="Minimum lot area (sqm)" name="lot_min" type="number" step="any" inputMode="decimal" defaultValue={v("lot_min")} />
        <Field label="Maximum lot area (sqm)" name="lot_max" type="number" step="any" inputMode="decimal" defaultValue={v("lot_max")} />
        <Field label="Minimum floor area (sqm)" name="floor_min" type="number" step="any" inputMode="decimal" defaultValue={v("floor_min")} />
        <Field label="Maximum floor area (sqm)" name="floor_max" type="number" step="any" inputMode="decimal" defaultValue={v("floor_max")} />
        <Field label="Bedrooms needed (at least)" name="bedrooms" type="number" inputMode="numeric" defaultValue={v("bedrooms")} />
        <Field label="Bathrooms needed (at least)" name="bathrooms" type="number" inputMode="numeric" defaultValue={v("bathrooms")} />
        <Field label="Parking slots needed (at least)" name="parking_required" type="number" inputMode="numeric" defaultValue={v("parking_required")} />
        <Select label="Furnishing preference" name="furnishing" options={FURNISHING} blank="No preference" defaultValue={v("furnishing")} />
      </div>
      <p className="sub" style={{ margin: 0 }}>Required features must be present. Preferred features only raise the score. A feature in both lists counts as required.</p>
      <Tags name="required_features" label="Required features" picked={list("required_features")} />
      <Field label="Other required features (separate with commas)" name="required_custom" defaultValue={state?.values?.required_custom as string ?? custom("required_features")} />
      <Tags name="preferred_features" label="Preferred features" picked={list("preferred_features")} />
      <Field label="Other preferred features (separate with commas)" name="preferred_custom" defaultValue={state?.values?.preferred_custom as string ?? custom("preferred_features")} />
      <div className="cols">
        <Select label="Target timeline" name="timeline" options={TIMELINES} blank="Not set" defaultValue={v("timeline")} />
        <Field label="Timeline notes or date" name="timeline_notes" defaultValue={v("timeline_notes")} />
      </div>
      <TextArea label="Special requirements and notes" name="notes" defaultValue={v("notes")} />
      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      <div className="inline">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save and find matches"}</button>
        <Link className="btn quiet" href="/matching">Cancel</Link>
      </div>
    </form>
  );
}
