import { notFound } from "next/navigation";
import { ActivityForm } from "@/components/activity-form";
import { manilaParts } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { saveActivity } from "../../../activities/actions";

export default async function LogPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ deal?: string }> }) {
  const { id } = await params;
  const { deal } = await searchParams;
  const sb = await createClient();
  const [{ data: c }, { data: properties }, { data: reqs }] = await Promise.all([
    sb.from("contacts").select("full_name").eq("id", id).maybeSingle(),
    sb.from("properties").select("id,title").is("archived_at", null).order("title").limit(500),
    sb.from("requirements").select("id,reference").eq("contact_id", id),
  ]);
  if (!c) notFound();
  const now = manilaParts();
  return (
    <div className="page">
      <div className="pagehead"><h1>Log communication with {c.full_name}</h1></div>
      <p className="sub" style={{ margin: 0 }}>Estate-Tik does not read your chats. Record what matters here so the history stays in one place.</p>
      <ActivityForm action={saveActivity.bind(null, id)} properties={properties ?? []} requirements={reqs ?? []} defaults={now} cancelHref={deal ? `/deals/${deal}` : `/contacts/${id}`} dealId={deal} />
    </div>
  );
}

export const metadata = { title: "Log communication" };
