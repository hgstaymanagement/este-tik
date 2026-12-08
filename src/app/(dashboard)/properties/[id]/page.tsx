import Link from "next/link";
import { notFound } from "next/navigation";
import { MatchCard, type MatchRow } from "@/components/match-card";
import { FileUploader } from "@/components/file-uploader";
import { EXTRA_FIELDS, LISTING_STATUSES } from "@/lib/constants";
import { authorizationNote } from "@/lib/dates";
import { priceLine } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteDocument } from "../../documents/actions";
import { setArchived, setListingStatus } from "../actions";

type Owner = { contacts: { id: string; full_name: string; phone: string | null } };
type PM = MatchRow & { requirements: { id: string; reference: string; transaction_type: string; contacts: { id: string; full_name: string } } };
type Doc = { id: string; storage_path: string; file_name: string; mime_type: string };

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: p }, { data: owners }, { data: docs }, { data: { user } }, { data: pm }] = await Promise.all([
    sb.from("properties").select("*").eq("id", id).maybeSingle(),
    sb.from("property_owners").select("contacts(id,full_name,phone)").eq("property_id", id).returns<Owner[]>(),
    sb.from("documents").select("id,storage_path,file_name,mime_type").eq("property_id", id).order("created_at").returns<Doc[]>(),
    sb.auth.getUser(),
    sb.from("property_matches")
      .select("id,score,quality_label,status,source,sent_at,matched_criteria,unmet_mandatory,conflicting_criteria,unknown_criteria,score_breakdown,requirements(id,reference,transaction_type,contacts(id,full_name))")
      .eq("property_id", id).neq("status", "dismissed").order("score", { ascending: false }).returns<PM[]>(),
  ]);
  if (!p || !user) notFound();

  const signed = docs?.length ? (await sb.storage.from("estate-tik-files").createSignedUrls(docs.map((d) => d.storage_path), 3600)).data ?? [] : [];
  const url = (path: string) => signed.find((s) => s.path === path)?.signedUrl ?? undefined;
  const photos = (docs ?? []).filter((d) => d.mime_type.startsWith("image/"));
  const files = (docs ?? []).filter((d) => !d.mime_type.startsWith("image/"));
  const note = authorizationNote(p.authorization_expiry);
  const extras = (EXTRA_FIELDS[p.category] ?? []).map((e) => [e.label, p.attributes?.[e.key]] as [string, string | undefined]);
  const facts: [string, string | number | null | undefined][] = [
    ["Reference", p.listing_ref], ["Category", p.category], ["Type", p.transaction_type],
    ["Location", [p.address, p.barangay, p.city, p.province].filter(Boolean).join(", ")],
    ["Lot area", p.lot_area_sqm && `${p.lot_area_sqm} sqm`], ["Floor area", p.floor_area_sqm && `${p.floor_area_sqm} sqm`],
    ["Bedrooms", p.bedrooms], ["Bathrooms", p.bathrooms], ["Parking", p.parking_slots], ["Furnishing", p.furnishing],
    ["Authorization", [p.authorization_ref, p.authorization_expiry && `expires ${p.authorization_expiry}`].filter(Boolean).join(", ")],
    ...extras,
  ];

  return (
    <div className="page">
      <div className="pagehead">
        <div>
          <h1>{p.title}</h1>
          <p className="sub">{priceLine(p)}{p.price_negotiable ? " · negotiable" : ""}</p>
          {note && <p className="sub danger">{note}</p>}
        </div>
        <div className="inline">
          <Link className="btn quiet" href={`/viewings/new?property=${id}`}>Schedule viewing</Link>
          <Link className="btn quiet" href={`/deals/new?property=${id}`}>Create deal</Link>
          <Link className="btn" href={`/properties/${id}/edit`}>Edit</Link>
        </div>
      </div>

      <section className="tile">
        <dl className="facts">
          {facts.filter(([, val]) => val !== null && val !== undefined && val !== "" && val !== 0).map(([k, val]) => <div key={k}><dt>{k}</dt><dd>{val}</dd></div>)}
        </dl>
        {p.description && <p style={{ whiteSpace: "pre-wrap" }}>{p.description}</p>}
        {p.amenities?.length > 0 && <p className="meta">Amenities: {p.amenities.join(", ")}</p>}
        {p.inclusions && <p className="meta">Inclusions: {p.inclusions}</p>}
        {p.notes && <p className="meta" style={{ whiteSpace: "pre-wrap" }}>Private notes: {p.notes}</p>}
      </section>

      <section className="tile">
        <h2>Listing status</h2>
        <form action={setListingStatus.bind(null, id)} className="inline">
          <label>Status<select name="status" defaultValue={p.listing_status}>{LISTING_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <button className="btn quiet">Update</button>
        </form>
      </section>

      <section className="tile">
        <h2>Owners</h2>
        {(owners ?? []).map((o) => (
          <Link key={o.contacts.id} href={`/contacts/${o.contacts.id}`} className="row rowlink">
            <div><b>{o.contacts.full_name}</b><span className="meta">{o.contacts.phone}</span></div>
          </Link>
        ))}
        {!owners?.length && <p className="empty">No owner linked yet. Edit the property to add one.</p>}
      </section>

      <h2 style={{ margin: ".5rem 0 0" }}>Potential buyers and tenants</h2>
      {(pm ?? []).map((m) => (
        <MatchCard key={m.id} m={m} title={m.requirements.contacts.full_name} href={`/matching/${m.requirements.id}`}
          subtitle={`${m.requirements.transaction_type === "Buy" ? "Wants to buy" : "Wants to lease"} · ${m.requirements.reference}`}
          links={[{ label: "View client", href: `/contacts/${m.requirements.contacts.id}` }]} />
      ))}
      {!pm?.length && <p className="tile empty">No matching clients yet. Matches appear automatically when a requirement fits this listing.</p>}

      <section className="tile">
        <h2>Photos and documents</h2>
        {photos.length > 0 && (
          <div className="photos">
            {photos.map((d) => (
              <form key={d.id} action={deleteDocument.bind(null, "property", id, d.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url(d.storage_path)} alt={d.file_name} loading="lazy" />
                <button className="btn quiet" style={{ marginTop: ".25rem", minHeight: 40 }} aria-label={`Remove ${d.file_name}`}>Remove</button>
              </form>
            ))}
          </div>
        )}
        {files.map((d) => (
          <form key={d.id} action={deleteDocument.bind(null, "property", id, d.id)} className="row">
            <a href={url(d.storage_path)} target="_blank" rel="noopener noreferrer"><b>{d.file_name}</b></a>
            <button className="btn quiet" style={{ minHeight: 40 }}>Remove</button>
          </form>
        ))}
        <FileUploader scope="property" ownerId={id} userId={user.id} />
      </section>

      <section className="tile">
        <form action={setArchived.bind(null, id, !p.archived_at)}>
          <button className="btn quiet">{p.archived_at ? "Restore property" : "Archive property"}</button>
        </form>
      </section>
    </div>
  );
}

export const metadata = { title: "Property" };
