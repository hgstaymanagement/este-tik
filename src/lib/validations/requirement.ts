import { z } from "zod";
import { CATEGORIES, FURNISHING, REQ_STATUSES, REQ_TYPES, TIMELINES } from "@/lib/constants";
import { int, longText, num, text } from "./common";

const tags = z.array(z.string().trim().min(1).max(80)).max(30);
const csv = text.transform((v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20) : []));
const dedupe = (a: string[]) => [...new Map(a.map((x) => [x.toLowerCase(), x])).values()];

export const requirementSchema = z
  .object({
    contact_id: z.uuid("Choose the client this requirement belongs to."),
    transaction_type: z.enum(REQ_TYPES),
    category: text.refine((v) => v === null || (CATEGORIES as readonly string[]).includes(v), "Choose a valid category."),
    budget_min: num, budget_max: num, lot_min: num, lot_max: num, floor_min: num, floor_max: num,
    bedrooms: int, bathrooms: int, parking_required: int,
    furnishing: text.refine((v) => v === null || (FURNISHING as readonly string[]).includes(v), "Choose a furnishing option."),
    required_features: tags, preferred_features: tags,
    required_custom: csv, preferred_custom: csv,
    locations: longText.transform((v) => (v ? dedupe(v.split(/[\n,]/).map((s) => s.trim()).filter(Boolean)).slice(0, 15) : [])),
    timeline: text.refine((v) => v === null || (TIMELINES as readonly string[]).includes(v), "Choose a valid timeline."),
    timeline_notes: text, notes: longText,
    status: z.enum(REQ_STATUSES),
  })
  .superRefine((r, ctx) => {
    const pair = (a: number | null, b: number | null, path: string, msg: string) => {
      if (a != null && b != null && b < a) ctx.addIssue({ code: "custom", message: msg, path: [path] });
    };
    pair(r.budget_min, r.budget_max, "budget_max", "The maximum budget cannot be below the minimum.");
    pair(r.lot_min, r.lot_max, "lot_max", "The maximum lot area cannot be below the minimum.");
    pair(r.floor_min, r.floor_max, "floor_max", "The maximum floor area cannot be below the minimum.");
  })
  .transform(({ required_custom, preferred_custom, ...r }) => ({
    ...r,
    required_features: dedupe([...r.required_features, ...required_custom]),
    preferred_features: dedupe([...r.preferred_features, ...preferred_custom]).filter(
      (f) => !r.required_features.some((x) => x.toLowerCase() === f.toLowerCase()),
    ),
  }));
