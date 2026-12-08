import { z } from "zod";
import { CATEGORIES, FURNISHING, LISTING_STATUSES, TX_TYPES } from "@/lib/constants";
import { date, int, longText, num, text } from "./common";

export const propertySchema = z
  .object({
    title: z.string().trim().min(1, "A title is required.").max(200),
    category: z.enum(CATEGORIES),
    transaction_type: z.enum(TX_TYPES),
    listing_status: z.enum(LISTING_STATUSES),
    address: text, province: text, city: text, barangay: text, neighborhood: text,
    lot_area_sqm: num, floor_area_sqm: num, bedrooms: int, bathrooms: int, parking_slots: int,
    furnishing: text.refine((v) => v === null || (FURNISHING as readonly string[]).includes(v), "Choose a furnishing option."),
    sale_price: num, monthly_rent: num,
    price_negotiable: z.preprocess((v) => v === "on", z.boolean()),
    description: longText, inclusions: longText, notes: longText,
    amenities: text.transform((v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30) : [])),
    authorization_ref: text, authorization_start: date, authorization_expiry: date,
    owners: z.array(z.uuid()),
  })
  .refine((p) => !p.authorization_start || !p.authorization_expiry || p.authorization_expiry >= p.authorization_start, {
    message: "The authorization expiry cannot be before its start date.", path: ["authorization_expiry"],
  });
