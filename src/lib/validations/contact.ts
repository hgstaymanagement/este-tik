import { z } from "zod";
import { CONTACT_STATUSES, ROLES } from "@/lib/constants";
import { longText, text, webUrl } from "./common";

export const contactSchema = z.object({
  full_name: z.string().trim().min(1, "Full name is required.").max(200),
  phone: text,
  email: text.refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email address."),
  whatsapp: text, facebook_url: webUrl, messenger_url: webUrl, viber: text, telegram: text,
  address: text, company: text, lead_source: text, notes: longText,
  status: z.enum(CONTACT_STATUSES),
  roles: z.array(z.enum(ROLES)),
});
