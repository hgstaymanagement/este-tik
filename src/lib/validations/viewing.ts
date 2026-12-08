import { z } from "zod";
import { manilaToUtc } from "@/lib/dates";
import { longText } from "./common";
import { optId } from "./followup";

export const viewingSchema = z
  .object({
    contact_id: z.uuid("Choose who is viewing."), property_id: z.uuid("Choose the property."),
    requirement_id: optId, deal_id: optId,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."), time: z.string().regex(/^\d{2}:\d{2}$/, "Choose a time."),
    notes: longText,
  })
  .refine((v) => manilaToUtc(v.date, v.time) !== null, { message: "That date or time is not valid.", path: ["date"] })
  .transform(({ date, time, ...v }) => ({ ...v, scheduled_at: manilaToUtc(date, time)!.toISOString() }));
