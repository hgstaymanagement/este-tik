"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { EXTRA_FIELDS, LISTING_STATUSES, hasBuilding } from "@/lib/constants";
import { syncProperty } from "@/lib/match-service";
import { createClient } from "@/lib/supabase/server";
import { readForm } from "@/lib/validations/common";
import { propertySchema } from "@/lib/validations/property";

export type PropertyState = { error?: string; values?: Record<string, string | string[]> } | undefined;
const refresh = (id?: string) => {
  revalidatePath("/matching", "layout");
  revalidatePath("/properties");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/properties/${id}`);
};

export async function saveProperty(id: string | null, _: PropertyState, fd: FormData): Promise<PropertyState> {
  const values = readForm(fd, ["owners"]);
  const parsed = propertySchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const { owners, ...p } = parsed.data;

  // Category-specific fields live in the attributes JSON column.
  const attributes = Object.fromEntries(
    (EXTRA_FIELDS[p.category] ?? [])
      .map((e) => [e.key, String(fd.get(`attr_${e.key}`) ?? "").trim().slice(0, 200)] as const)
      .filter(([, v]) => v),
  );
  const building = hasBuilding(p.category);
  const row = {
    ...p, attributes,
    sale_price: p.transaction_type === "For Lease" ? null : p.sale_price,
    monthly_rent: p.transaction_type === "For Sale" ? null : p.monthly_rent,
    ...(building ? {} : { floor_area_sqm: null, bedrooms: null, bathrooms: null, parking_slots: null, furnishing: null }),
  };

  const sb = await createClient();
  let propertyId = id;
  if (id) {
    const { error } = await sb.from("properties").update(row).eq("id", id);
    if (error) return { error: "The property could not be saved. Please try again.", values };
  } else {
    const { data, error } = await sb.from("properties").insert(row).select("id").single();
    if (error || !data) return { error: "The property could not be saved. Please try again.", values };
    propertyId = data.id;
  }
  await sb.from("property_owners").delete().eq("property_id", propertyId);
  if (owners.length) await sb.from("property_owners").insert(owners.map((contact_id) => ({ property_id: propertyId, contact_id })));
  await syncProperty(sb, propertyId!);
  refresh(propertyId!);
  redirect(`/properties/${propertyId}`);
}

export async function setListingStatus(id: string, fd: FormData) {
  const status = z.enum(LISTING_STATUSES).safeParse(fd.get("status"));
  if (!status.success) return;
  const sb = await createClient();
  await sb.from("properties").update({ listing_status: status.data }).eq("id", id);
  await syncProperty(sb, id);
  refresh(id);
}

export async function setArchived(id: string, archive: boolean) {
  const sb = await createClient();
  await sb.from("properties").update({ archived_at: archive ? new Date().toISOString() : null }).eq("id", id);
  await syncProperty(sb, id);
  refresh(id);
}
