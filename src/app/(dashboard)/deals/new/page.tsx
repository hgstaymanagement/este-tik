import { DealForm } from "@/components/deal-form";
import { createClient } from "@/lib/supabase/server";
import { createDeal } from "../actions";

type SP = { contact?: string; property?: string; pipeline?: string };

export default async function NewDealPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sb = await createClient();
  const [{ data: contacts }, { data: properties }] = await Promise.all([
    sb.from("contacts").select("id,full_name").is("archived_at", null).order("full_name").limit(500),
    sb.from("properties").select("id,title,transaction_type").is("archived_at", null).order("title").limit(500),
  ]);
  return (
    <div className="page">
      <div className="pagehead"><h1>Create deal</h1></div>
      <p className="sub" style={{ margin: 0 }}>A deal links an existing contact to an existing property. Nothing is copied, so edits to either stay in sync.</p>
      <DealForm mode="create" action={createDeal} contacts={contacts ?? []} properties={properties ?? []}
        initial={{ contact: sp.contact, property: sp.property, pipeline: sp.pipeline === "lease" ? "lease" : "sales" }} />
    </div>
  );
}

export const metadata = { title: "Create deal" };
