import { notFound } from "next/navigation";
import { DealForm } from "@/components/deal-form";
import { isClosed } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { updateDeal } from "../../actions";

export default async function EditDealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data: d } = await sb.from("deals").select("*").eq("id", id).maybeSingle();
  if (!d) notFound();
  return (
    <div className="page">
      <div className="pagehead"><h1>Edit deal {d.reference}</h1></div>
      <DealForm mode="edit" action={updateDeal.bind(null, id)} deal={d} closed={isClosed(d.stage)} />
    </div>
  );
}

export const metadata = { title: "Edit deal" };
