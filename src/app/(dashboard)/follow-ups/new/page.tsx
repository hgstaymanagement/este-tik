import Link from "next/link";
import { FollowUpForm } from "@/components/followup-form";
import { manilaTomorrow } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { saveFollowUp } from "../actions";

type SP = { contact?: string; property?: string; requirement?: string; title?: string; after?: string };

export default async function NewFollowUpPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sb = await createClient();
  const [{ data: contacts }, { data: properties }, { data: reqs }] = await Promise.all([
    sb.from("contacts").select("id,full_name").is("archived_at", null).order("full_name").limit(500),
    sb.from("properties").select("id,title").is("archived_at", null).order("title").limit(500),
    sb.from("requirements").select("id,reference,contacts(full_name)").eq("status", "Active").limit(500).returns<{ id: string; reference: string; contacts: { full_name: string } }[]>(),
  ]);
  const tomorrow = manilaTomorrow();
  const back = sp.contact ? `/contacts/${sp.contact}` : "/follow-ups";
  return (
    <div className="page">
      <div className="pagehead"><h1>{sp.after ? "Schedule the next follow-up" : "New follow-up"}</h1></div>
      {sp.after && (
        <p className="notice" role="status">Follow-up completed. Keeping the conversation moving is how leads turn into deals. <Link href={back}>No further follow-up</Link></p>
      )}
      <FollowUpForm action={saveFollowUp.bind(null, null)} contacts={contacts ?? []} properties={properties ?? []}
        requirements={(reqs ?? []).map((r) => ({ id: r.id, reference: r.reference, name: r.contacts.full_name }))}
        initial={{ contact_id: sp.contact ?? "", property_id: sp.property ?? "", requirement_id: sp.requirement ?? "", title: sp.title?.slice(0, 200) ?? "", due_date: tomorrow.date, due_time: "09:00" }}
        returnTo={back} />
    </div>
  );
}

export const metadata = { title: "New follow-up" };
