"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { ContactState } from "@/app/(dashboard)/contacts/actions";
import { CONTACT_STATUSES, ROLES } from "@/lib/constants";
import { Field, Select, TextArea } from "./form";

type Props = {
  action: (s: ContactState, fd: FormData) => Promise<ContactState>;
  contact?: Record<string, string | null> | null;
  roles?: string[];
};

export function ContactForm({ action, contact, roles = [] }: Props) {
  const [state, run, pending] = useActionState(action, undefined);
  const v = (k: string) => (state?.values?.[k] as string | undefined) ?? contact?.[k] ?? "";
  const picked = (state?.values?.roles as string[] | undefined) ?? roles;
  return (
    <form action={run} className="tile page">
      <div className="cols">
        <Field label="Full name" name="full_name" defaultValue={v("full_name")} required />
        <Field label="Contact number" name="phone" type="tel" inputMode="tel" placeholder="0917 123 4567" defaultValue={v("phone")} />
        <Field label="Email" name="email" type="email" inputMode="email" defaultValue={v("email")} />
        <Select label="Status" name="status" options={CONTACT_STATUSES} defaultValue={v("status") || "New"} />
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="sub" style={{ marginTop: 0 }}>Roles (choose any that apply)</legend>
        <div className="checks">
          {ROLES.map((r) => (
            <label className="check" key={r}><input type="checkbox" name="roles" value={r} defaultChecked={picked.includes(r)} />{r}</label>
          ))}
        </div>
      </fieldset>
      <div className="cols">
        <Field label="WhatsApp number or link" name="whatsapp" defaultValue={v("whatsapp")} />
        <Field label="Viber number" name="viber" defaultValue={v("viber")} />
        <Field label="Telegram username or link" name="telegram" defaultValue={v("telegram")} />
        <Field label="Messenger link" name="messenger_url" type="url" defaultValue={v("messenger_url")} />
        <Field label="Facebook link" name="facebook_url" type="url" defaultValue={v("facebook_url")} />
        <Field label="Company" name="company" defaultValue={v("company")} />
        <Field label="Address" name="address" defaultValue={v("address")} />
        <Field label="Lead source" name="lead_source" defaultValue={v("lead_source")} />
      </div>
      <TextArea label="Notes" name="notes" defaultValue={v("notes")} />

      {state?.error && <p role="alert" className="notice warn">{state.error}</p>}
      {state?.duplicates && (
        <div role="alert" className="notice warn">
          <p style={{ margin: 0 }}><b>This looks like someone you already have.</b> Nothing was saved or merged.</p>
          <ul>
            {state.duplicates.map((d) => (
              <li key={d.id}><Link href={`/contacts/${d.id}`} target="_blank">{d.full_name}</Link>{d.phone ? `, ${d.phone}` : ""}{d.email ? `, ${d.email}` : ""}</li>
            ))}
          </ul>
          <button className="btn" name="confirm_duplicate" value="1" disabled={pending}>Save as a separate contact</button>
        </div>
      )}
      <div className="inline">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save contact"}</button>
        <Link className="btn quiet" href="/contacts">Cancel</Link>
      </div>
    </form>
  );
}
