import { RequirementForm } from "@/components/requirement-form";
import { createClient } from "@/lib/supabase/server";
import { saveRequirement } from "../actions";

export default async function NewRequirementPage({ searchParams }: { searchParams: Promise<{ contact?: string }> }) {
  const { contact } = await searchParams;
  const sb = await createClient();
  const { data: contacts } = await sb.from("contacts").select("id,full_name").is("archived_at", null).order("full_name").limit(500);
  return (
    <div className="page">
      <div className="pagehead"><h1>New requirement</h1></div>
      <RequirementForm action={saveRequirement.bind(null, null)} contacts={contacts ?? []} contactId={contact} />
    </div>
  );
}

export const metadata = { title: "New requirement" };
