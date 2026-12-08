import Link from "next/link";
import { notFound } from "next/navigation";
import { FileUploader } from "@/components/file-uploader";
import { PIPELINE_LABEL, isClosed, isWon, stagesFor } from "@/lib/constants";
import { formatManila } from "@/lib/dates";
import { php } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteDocument } from "../../documents/actions";
import { moveStage, setDealArchived } from "../actions";

type Deal = {
  id: string; reference: string; pipeline: string; stage: string; deal_amount: number | null; expected_closing: string | null; actual_closing: string | null;
  commission_rate: number | null; expected_commission: number | null; actual_commission: number | null; notes: string | null; archived_at: string | null;
  contacts: { id: string; full_name: string; phone: string | null };
  deal_properties: { properties: { id: string; title: string; listing_ref: string; property_owners: { contacts: { id: string; full_name: string } }[] } }[];
};
type Hist = { id: string; from_stage: string | null; to_stage: string; note: string | null; changed_at: string };
type Doc = { id: string; storage_path: string; file_name: string };
const FMT = { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" } as const;

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: d }, { data: hist }, { data: views }, { data: acts }, { data: docs }, { data: { user } }] = await Promise.all([
    sb.from("deals").select("*, contacts(id,full_name,phone), deal_properties(properties(id,title,listing_ref,property_owners(contacts(id,full_name))))").eq("id", id).maybeSingle<Deal>(),
    sb.from("deal_stage_history").select("id,from_stage,to_stage,note,changed_at").eq("deal_id", id).order("changed_at", { ascending: false }).returns<Hist[]>(),
    sb.from("viewings").select("id,scheduled_at,status").eq("deal_id", id).order("scheduled_at", { ascending: false }).limit(10),
    sb.from("activities").select("id,channel,direction,occurred_at,summary").eq("deal_id", id).order("occurred_at", { ascending: false }).limit(15),
    sb.from("documents").select("id,storage_path,file_name").eq("deal_id", id).order("created_at").returns<Doc[]>(),
    sb.auth.getUser(),
  ]);
  if (!d || !user) notFound();
  const prop = d.deal_properties[0]?.properties;
  const stages = stagesFor(d.pipeline);
  const next = stages[stages.indexOf(d.stage) + 1];
  // One-tap advance never closes a deal; closing is a deliberate choice in the selector.
  const canAdvance = !isClosed(d.stage) && !!next && !isClosed(next);
  const signed = docs?.length ? (await sb.storage.from("estate-tik-files").createSignedUrls(docs.map((x) => x.storage_path), 3600)).data ?? [] : [];
  const facts: [string, React.ReactNode][] = [
    ["Pipeline", PIPELINE_LABEL[d.pipeline]],
    ["Contact", <Link key="c" href={`/contacts/${d.contacts.id}`}>{d.contacts.full_name}</Link>],
    ["Property", prop && <Link key="p" href={`/properties/${prop.id}`}>{prop.title}</Link>],
    [d.pipeline === "lease" ? "Lessor" : "Owner", prop?.property_owners.length ? prop.property_owners.map((o, i) => <span key={o.contacts.id}>{i > 0 && ", "}<Link href={`/contacts/${o.contacts.id}`}>{o.contacts.full_name}</Link></span>) : null],
    [d.pipeline === "lease" ? "Monthly rent" : "Deal amount", d.deal_amount != null ? php(d.deal_amount) : null],
    ["Expected closing", d.expected_closing], ["Actual closing", d.actual_closing],
    ["Commission rate", d.commission_rate != null ? `${d.commission_rate}%` : null],
    ["Expected commission", d.expected_commission != null ? php(d.expected_commission) : null],
    ["Actual commission", d.actual_commission != null ? php(d.actual_commission) : null],
  ];
  return (
    <div className="page">
      <div className="pagehead">
        <div><h1>{d.contacts.full_name}</h1><p className="sub">{d.reference} · {d.stage}{d.archived_at ? " · archived" : ""}</p></div>
        <Link className="btn" href={`/deals/${id}/edit`}>Edit</Link>
      </div>
      {isWon(d.stage) && <p className="notice" role="status">Closed. Record the actual commission by editing the deal{prop && <>, and update <Link href={`/properties/${prop.id}`}>the property&apos;s listing status</Link></>}.</p>}
      <section className="tile">
        <dl className="facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {d.notes && <p style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}>{d.notes}</p>}
      </section>
      <section className="tile">
        <h2>Stage</h2>
        <form action={moveStage.bind(null, id)} className="page">
          <div className="cols">
            <label>Move to<select name="stage" defaultValue={d.stage}>{stages.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Note (optional)<input name="note" maxLength={500} placeholder="Offer accepted at ₱6.2M" /></label>
          </div>
          <div className="inline"><button className="btn">Update stage</button></div>
        </form>
        {canAdvance && (
          <form action={moveStage.bind(null, id)} style={{ marginTop: ".5rem" }}><input type="hidden" name="stage" value={next} /><button className="btn quiet">Advance to {next}</button></form>
        )}
      </section>
      <section className="tile">
        <h2>Stage history</h2>
        {(hist ?? []).map((h) => (
          <div className="row" key={h.id} style={{ display: "block" }}>
            <b>{h.from_stage ? `${h.from_stage} → ${h.to_stage}` : `Started at ${h.to_stage}`}</b>
            <span className="meta" style={{ display: "block" }}>{formatManila(h.changed_at, FMT)}</span>
            {h.note && <span className="meta" style={{ display: "block" }}>{h.note}</span>}
          </div>
        ))}
      </section>
      <section className="tile">
        <div className="pagehead" style={{ margin: 0 }}><h2 style={{ margin: 0 }}>Viewings and activity</h2>
          <div className="inline">
            <Link className="btn quiet small" href={`/viewings/new?contact=${d.contacts.id}${prop ? `&property=${prop.id}` : ""}&deal=${id}`}>Schedule viewing</Link>
            <Link className="btn quiet small" href={`/contacts/${d.contacts.id}/log?deal=${id}`}>Log communication</Link>
          </div>
        </div>
        {(views ?? []).map((v) => <div className="row" key={v.id}><b>Viewing</b><span className="meta">{formatManila(v.scheduled_at, FMT)} · {v.status.replace("_", " ")}</span></div>)}
        {(acts ?? []).map((a) => <div className="row" key={a.id} style={{ display: "block" }}><b>{a.channel}, {a.direction}</b><span className="meta" style={{ display: "block" }}>{formatManila(a.occurred_at, FMT)}</span><p style={{ margin: ".25rem 0 0" }}>{a.summary}</p></div>)}
        {!views?.length && !acts?.length && <p className="empty" style={{ marginTop: ".75rem" }}>Nothing recorded against this deal yet.</p>}
      </section>
      <section className="tile">
        <h2>Documents</h2>
        {(docs ?? []).map((x) => (
          <form key={x.id} action={deleteDocument.bind(null, "deal", id, x.id)} className="row">
            <a href={signed.find((s) => s.path === x.storage_path)?.signedUrl ?? undefined} target="_blank" rel="noopener noreferrer"><b>{x.file_name}</b></a>
            <button className="btn quiet" style={{ minHeight: 40 }}>Remove</button>
          </form>
        ))}
        <FileUploader scope="deal" ownerId={id} userId={user.id} />
      </section>
      <section className="tile">
        <form action={setDealArchived.bind(null, id, !d.archived_at)}><button className="btn quiet">{d.archived_at ? "Restore deal" : "Archive deal"}</button></form>
      </section>
    </div>
  );
}

export const metadata = { title: "Deal" };
