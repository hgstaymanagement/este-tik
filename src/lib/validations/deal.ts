import { z } from "zod";
import { PIPELINES, stagesFor } from "@/lib/constants";
import { commissionFrom } from "@/lib/deals";
import { date, longText, num } from "./common";

const money = {
  deal_amount: num, expected_closing: date, commission_rate: num, expected_commission: num, notes: longText,
};
const withCommission = <T extends { deal_amount: number | null; commission_rate: number | null; expected_commission: number | null }>(d: T) => ({
  ...d, expected_commission: d.expected_commission ?? commissionFrom(d.deal_amount, d.commission_rate),
});
const rate = (r: { commission_rate: number | null }) => r.commission_rate == null || r.commission_rate <= 100;
const rateIssue = { message: "The commission rate is a percentage between 0 and 100.", path: ["commission_rate"] };

export const createDealSchema = z
  .object({ contact_id: z.uuid("Choose the contact."), property_id: z.uuid("Choose the property."), pipeline: z.enum(PIPELINES), stage: z.string(), ...money })
  .refine((d) => stagesFor(d.pipeline).includes(d.stage), { message: "That stage does not belong to this pipeline.", path: ["stage"] })
  .refine(rate, rateIssue)
  .transform(withCommission);

export const updateDealSchema = z
  .object({ ...money, actual_commission: num, actual_closing: date })
  .refine(rate, rateIssue)
  .transform(withCommission);
