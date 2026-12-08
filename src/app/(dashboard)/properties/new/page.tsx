import { PropertyForm } from "@/components/property-form";
import { createClient } from "@/lib/supabase/server";
import { saveProperty } from "../actions";

export default async function NewPropertyPage() {
  const sb = await createClient();
  const { data: contacts } = await sb.from("contacts").select("id,full_name,phone").is("archived_at", null).order("full_name").limit(500);
  return (
    <div className="page">
      <div className="pagehead"><h1>New property</h1></div>
      <PropertyForm action={saveProperty.bind(null, null)} contacts={contacts ?? []} />
    </div>
  );
}

export const metadata = { title: "New property" };
