"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import type { PropertyState } from "@/app/(dashboard)/properties/actions";
import { CATEGORIES, EXTRA_FIELDS, FURNISHING, LISTING_STATUSES, TX_TYPES, hasBuilding } from "@/lib/constants";
import { Field, Select, TextArea } from "./form";
import { OwnerPicker } from "./owner-picker";

type Row = Record<string, string | number | boolean | string[] | Record<string, string> | null>;
type Props = {
  action: (s: PropertyState, fd: FormData) => Promise<PropertyState>;
  property?: Row | null;
  ownerIds?: string[];
  contacts: { id: string; full_name: string; phone: string | null }[];
};

export function PropertyForm({ action, property, ownerIds = [], contacts }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const v = (k: string) => (state?.values?.[k] as string | undefined) ?? (property?.[k] as string | number | null | undefined) ?? "";
  const [category, setCategory] = useState<string>(String(v("category") || "Residential"));
  const [tx, setTx] = useState<string>(String(v("transaction_type") || "For Sale"));
  const attrs = (property?.attributes as Record<string, string> | undefined) ?? {};
  const amenities = (state?.values?.amenities as string | undefined) ?? (property?.amenities as string[] | undefined)?.join(", ") ?? "";
  const owners = (state?.values?.owners as string[] | undefined) ?? ownerIds;
  const building = hasBuilding(category);

  return (
    <form action={run} className="tile page">
      <div className="cols">
        <Field label="Title" name="title" defaultValue={v("title")} required />
        <Select label="Category" name="category" options={CATEGORIES} value={category} onChange={setCategory} />
        <Select label="Transaction type" name="transaction_type" options={TX_TYPES} value={tx} onChange={setTx} />
        <Select label="Listing status" name="listing_status" options={LISTING_STATUSES} defaultValue={v("listing_status") || "Draft"} />
      </div>
      <div className="cols">
        <Field label="Street address" name="address" defaultValue={v("address")} />
        <Field label="Barangay" name="barangay" defaultValue={v("barangay")} />
        <Field label="City or municipality" name="city" defaultValue={v("city")} />
        <Field label="Province" name="province" defaultValue={v("province")} />
        <Field label="Subdivision or neighborhood" name="neighborhood" defaultValue={v("neighborhood")} />
      </div>
      <div className="cols">
        <Field label="Lot area (sqm)" name="lot_area_sqm" type="number" step="any" inputMode="decimal" defaultValue={v("lot_area_sqm")} />
        {building && <>
          <Field label="Floor area (sqm)" name="floor_area_sqm" type="number" step="any" inputMode="decimal" defaultValue={v("floor_area_sqm")} />
          <Field label="Bedrooms" name="bedrooms" type="number" inputMode="numeric" defaultValue={v("bedrooms")} />
          <Field label="Bathrooms" name="bathrooms" type="number" inputMode="numeric" defaultValue={v("bathrooms")} />
          <Field label="Parking slots" name="parking_slots" type="number" inputMode="numeric" defaultValue={v("parking_slots")} />
          <Select label="Furnishing" name="furnishing" options={FURNISHING} blank="Not specified" defaultValue={v("furnishing")} />
        </>}
        {(EXTRA_FIELDS[category] ?? []).map((e) => (
          <Field key={e.key} label={e.label} name={`attr_${e.key}`} defaultValue={attrs[e.key]} />
        ))}
      </div>
      <div className="cols">
        {tx !== "For Lease" && <Field label="Sale price (₱)" name="sale_price" type="number" step="any" inputMode="decimal" defaultValue={v("sale_price")} />}
        {tx !== "For Sale" && <Field label="Monthly rent (₱)" name="monthly_rent" type="number" step="any" inputMode="decimal" defaultValue={v("monthly_rent")} />}
        <label className="check" style={{ alignSelf: "end" }}>
          <input type="checkbox" name="price_negotiable" defaultChecked={Boolean(property?.price_negotiable)} />Price is negotiable
        </label>
      </div>
      <TextArea label="Description" name="description" defaultValue={v("description")} />
      <div className="cols">
        <Field label="Amenities (separate with commas)" name="amenities" defaultValue={amenities} />
        <Field label="Inclusions" name="inclusions" defaultValue={v("inclusions")} />
      </div>
      <div className="cols">
        <Field label="Authorization reference" name="authorization_ref" defaultValue={v("authorization_ref")} />
        <Field label="Authorization start" name="authorization_start" type="date" defaultValue={v("authorization_start")} />
        <Field label="Authorization expiry" name="authorization_expiry" type="date" defaultValue={v("authorization_expiry")} />
      </div>
      <OwnerPicker contacts={contacts} selected={owners} />
      <TextArea label="Private notes" name="notes" defaultValue={v("notes")} />
      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      <div className="inline">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save property"}</button>
        <Link className="btn quiet" href="/properties">Cancel</Link>
      </div>
    </form>
  );
}
