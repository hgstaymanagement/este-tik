import Link from "next/link";
import { CONTACT_STATUSES, ROLES } from "@/lib/constants";
import { cleanQuery } from "@/lib/format";
import { normalizePhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

type SP = { q?: string; status?: string; role?: string };

export default async function ContactsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { q = "", status = "", role = "" } = await searchParams;
  const sb = await createClient();
  let query = sb.from("contacts").select("id,full_name,phone,email,company,status,contact_roles(role)").order("updated_at", { ascending: false }).limit(100);
  query = status === "Archived" ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (status && status !== "Archived" && (CONTACT_STATUSES as readonly string[]).includes(status)) query = query.eq("status", status);
  const term = cleanQuery(q);
  if (term) {
    const digits = normalizePhone(term);
    const parts = [`full_name.ilike.%${term}%`, `email.ilike.%${term}%`, `company.ilike.%${term}%`];
    if (digits && digits.length >= 3) parts.push(`phone_normalized.ilike.%${digits}%`);
    query = query.or(parts.join(","));
  }
  if ((ROLES as readonly string[]).includes(role)) {
    const { data: r } = await sb.from("contact_roles").select("contact_id").eq("role", role);
    query = query.in("id", (r ?? []).map((x) => x.contact_id));
  }
  const { data: contacts } = await query;
  const filtered = Boolean(term || status || role);

  return (
    <div className="page">
      <div className="pagehead"><h1>Contacts</h1><Link className="btn" href="/contacts/new">Add contact</Link></div>
      <form className="tile filters" role="search">
        <label>Search<input name="q" defaultValue={q} placeholder="Name, number, email, company" /></label>
        <label>Status<select name="status" defaultValue={status}><option value="">All active</option>{CONTACT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Role<select name="role" defaultValue={role}><option value="">Any role</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></label>
        <button className="btn">Search</button>
      </form>
      <section className="tile" aria-label="Contact list">
        {(contacts ?? []).map((c) => (
          <Link key={c.id} href={`/contacts/${c.id}`} className="row rowlink">
            <div>
              <b>{c.full_name}</b>
              <span className="meta">{[(c.contact_roles ?? []).map((r: { role: string }) => r.role).join(", "), c.phone, c.company].filter(Boolean).join(" · ")}</span>
            </div>
            <span className="meta">{c.status}</span>
          </Link>
        ))}
        {!contacts?.length && (
          <p className="empty">{filtered ? "No contacts match these filters." : "No contacts yet. Add your first one to start tracking leads."}</p>
        )}
      </section>
    </div>
  );
}

export const metadata = { title: "Contacts" };
