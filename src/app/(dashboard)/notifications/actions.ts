"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function markRead(id: string) {
  const sb = await createClient();
  await sb.from("notifications").update({ status: "read" }).eq("id", id).eq("channel", "in_app");
  revalidatePath("/notifications"); revalidatePath("/dashboard");
}
export async function markAllRead() {
  const sb = await createClient();
  await sb.from("notifications").update({ status: "read" }).eq("channel", "in_app").eq("status", "sent");
  revalidatePath("/notifications"); revalidatePath("/dashboard");
}
