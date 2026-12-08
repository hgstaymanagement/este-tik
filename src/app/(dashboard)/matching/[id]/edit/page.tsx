import { notFound } from "next/navigation";
import { RequirementForm } from "@/components/requirement-form";
import { createClient } from "@/lib/supabase/server";
import { saveRequirement } from "../../actions";

export default async function EditRequirementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: r }, { data: locs }, { data: contacts }] = await Promise.all([
    sb.from("requirements").select("*").eq("id", id).maybeSingle(),
    sb.from("requirement_locations").select("location").eq("requirement_id", id),
    sb.from("contacts").select("id,full_name").is("archived_at", null).order("full_name").limit(500),
  ]);
  if (!r) notFound();
  return (
    <div className="page">
      <div className="pagehead"><h1>Edit requirement {r.reference}</h1></div>
      <RequirementForm action={saveRequirement.bind(null, id)} contacts={contacts ?? []} requirement={r} locations={(locs ?? []).map((l) => l.location)} />
    </div>
  );
}

export const metadata = { title: "Edit requirement" };
