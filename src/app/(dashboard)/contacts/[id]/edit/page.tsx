import { notFound } from "next/navigation";
import { ContactForm } from "@/components/contact-form";
import { createClient } from "@/lib/supabase/server";
import { saveContact } from "../../actions";

export default async function EditContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data: contact } = await sb.from("contacts").select("*").eq("id", id).maybeSingle();
  if (!contact) notFound();
  const { data: roles } = await sb.from("contact_roles").select("role").eq("contact_id", id);
  return (
    <div className="page">
      <div className="pagehead"><h1>Edit {contact.full_name}</h1></div>
      <ContactForm action={saveContact.bind(null, id)} contact={contact} roles={(roles ?? []).map((r) => r.role)} />
    </div>
  );
}

export const metadata = { title: "Edit contact" };
