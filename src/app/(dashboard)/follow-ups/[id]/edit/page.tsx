import { notFound } from "next/navigation";
import { FollowUpForm } from "@/components/followup-form";
import { manilaParts } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { saveFollowUp } from "../../actions";

export default async function EditFollowUpPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: f }, { data: contacts }, { data: properties }, { data: reqs }] = await Promise.all([
    sb.from("follow_ups").select("*").eq("id", id).maybeSingle(),
    sb.from("contacts").select("id,full_name").is("archived_at", null).order("full_name").limit(500),
    sb.from("properties").select("id,title").is("archived_at", null).order("title").limit(500),
    sb.from("requirements").select("id,reference,contacts(full_name)").limit(500).returns<{ id: string; reference: string; contacts: { full_name: string } }[]>(),
  ]);
  if (!f) notFound();
  const when = manilaParts(f.due_at);
  return (
    <div className="page">
      <div className="pagehead"><h1>Edit follow-up</h1></div>
      <FollowUpForm action={saveFollowUp.bind(null, id)} contacts={contacts ?? []} properties={properties ?? []}
        requirements={(reqs ?? []).map((r) => ({ id: r.id, reference: r.reference, name: r.contacts.full_name }))}
        initial={{ contact_id: f.contact_id, property_id: f.property_id, requirement_id: f.requirement_id, title: f.title, due_date: when.date, due_time: when.time, method: f.method, priority: f.priority, notes: f.notes }}
        returnTo={`/follow-ups/${id}`} />
    </div>
  );
}

export const metadata = { title: "Edit follow-up" };
