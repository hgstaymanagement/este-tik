import Link from "next/link";
import { redirect } from "next/navigation";
import { Dock } from "@/components/layout/dock";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../(auth)/actions";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login"); // defence in depth; the proxy already guards this
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("channel", "in_app").eq("status", "sent");
  return (
    <>
      <a className="skip" href="#content">Skip to content</a>
      <div className="wrap">
        <header className="top">
          <p className="meta" style={{ margin: 0 }}>{user.email}</p>
          <div className="inline" style={{ alignItems: "center" }}>
            <Link className="btn quiet small" href="/notifications">Notifications{count ? ` (${count})` : ""}</Link>
            <Link className="btn quiet small" href="/settings">Settings</Link>
            <form action={signOut}><button className="btn quiet small">Sign out</button></form>
          </div>
        </header>
        <main id="content" tabIndex={-1}>{children}</main>
      </div>
      <Dock />
    </>
  );
}
