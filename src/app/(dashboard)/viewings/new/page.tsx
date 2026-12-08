import { ViewingForm } from "@/components/viewing-form";
import { manilaTomorrow } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { saveViewing } from "../actions";

type SP = { contact?: string; property?: string; requirement?: string; deal?: string };

export default async function NewViewingPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sb = await createClient();
  const [{ data: contacts }, { data: properties }, { data: reqs }, { data: deals }] = await Promise.all([
    sb.from("contacts").select("id,full_name").is("archived_at", null).order("full_name").limit(500),
    sb.from("properties").select("id,title").is("archived_at", null).order("title").limit(500),
    sb.from("requirements").select("id,reference,contacts(full_name)").eq("status", "Active").limit(500).returns<{ id: string; reference: string; contacts: { full_name: string } }[]>(),
    sb.from("deals").select("id,reference,stage,contacts(full_name)").is("archived_at", null).limit(500).returns<{ id: string; reference: string; stage: string; contacts: { full_name: string } }[]>(),
  ]);
  return (
    <div className="page">
      <div className="pagehead"><h1>Schedule a viewing</h1></div>
      <ViewingForm action={saveViewing} contacts={contacts ?? []} properties={properties ?? []}
        requirements={(reqs ?? []).map((r) => ({ id: r.id, label: `${r.contacts.full_name} · ${r.reference}` }))}
        deals={(deals ?? []).filter((d) => !/Closed/.test(d.stage)).map((d) => ({ id: d.id, label: `${d.contacts.full_name} · ${d.reference}` }))}
        initial={{ contact_id: sp.contact ?? "", property_id: sp.property ?? "", requirement_id: sp.requirement ?? "", deal_id: sp.deal ?? "", date: manilaTomorrow().date }} />
    </div>
  );
}

export const metadata = { title: "Schedule a viewing" };
