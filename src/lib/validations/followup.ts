import { z } from "zod";
import { ACTIVITY_CHANNELS, DIRECTIONS, PRIORITIES } from "@/lib/constants";
import { manilaToUtc } from "@/lib/dates";
import { longText, text } from "./common";

export const optId = z.preprocess((v) => (v === "" || v == null ? null : v), z.uuid().nullable());
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, "Choose a time.");
const channel = (list: readonly string[]) => text.refine((v) => v === null || list.includes(v), "Choose a valid method.");

export const followUpSchema = z
  .object({
    contact_id: z.uuid("Choose a contact."),
    title: z.string().trim().min(1, "Describe the follow-up.").max(200),
    due_date: dateStr, due_time: timeStr,
    method: channel(ACTIVITY_CHANNELS), priority: z.enum(PRIORITIES), notes: longText,
    property_id: optId, requirement_id: optId,
  })
  .refine((r) => manilaToUtc(r.due_date, r.due_time) !== null, { message: "That date or time is not valid.", path: ["due_date"] })
  .transform(({ due_date, due_time, ...r }) => ({ ...r, due_at: manilaToUtc(due_date, due_time)!.toISOString() }));

export const rescheduleSchema = z.object({ due_date: dateStr, due_time: timeStr })
  .refine((r) => manilaToUtc(r.due_date, r.due_time) !== null, "That date or time is not valid.")
  .transform((r) => manilaToUtc(r.due_date, r.due_time)!.toISOString());

export const activitySchema = z
  .object({
    channel: z.enum(ACTIVITY_CHANNELS), direction: z.enum(DIRECTIONS),
    occurred_date: dateStr, occurred_time: timeStr,
    summary: z.string().trim().min(1, "Summarize what was discussed.").max(5000),
    feedback: longText, next_action: text, property_id: optId, requirement_id: optId, deal_id: optId,
  })
  .refine((r) => manilaToUtc(r.occurred_date, r.occurred_time) !== null, { message: "That date or time is not valid.", path: ["occurred_date"] })
  .transform(({ occurred_date, occurred_time, ...r }) => ({ ...r, occurred_at: manilaToUtc(occurred_date, occurred_time)!.toISOString() }));
