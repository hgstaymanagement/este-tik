import { notFound } from "next/navigation";
import { PropertyForm } from "@/components/property-form";
import { createClient } from "@/lib/supabase/server";
import { saveProperty } from "../../actions";

export default async function EditPropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: property }, { data: owners }, { data: contacts }] = await Promise.all([
    sb.from("properties").select("*").eq("id", id).maybeSingle(),
    sb.from("property_owners").select("contact_id").eq("property_id", id),
    sb.from("contacts").select("id,full_name,phone").is("archived_at", null).order("full_name").limit(500),
  ]);
  if (!property) notFound();
  return (
    <div className="page">
      <div className="pagehead"><h1>Edit {property.title}</h1></div>
      <PropertyForm action={saveProperty.bind(null, id)} property={property} ownerIds={(owners ?? []).map((o) => o.contact_id)} contacts={contacts ?? []} />
    </div>
  );
}

export const metadata = { title: "Edit property" };
