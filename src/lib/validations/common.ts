import { z } from "zod";

export const text = z.string().trim().max(500).transform((v) => (v === "" ? null : v));
export const longText = z.string().trim().max(5000).transform((v) => (v === "" ? null : v));
export const webUrl = text.refine((v) => v === null || /^https?:\/\//i.test(v), "Use a full link starting with https://");
export const num = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number("Enter numbers only.").finite().nonnegative().nullable());
export const int = z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number("Enter whole numbers only.").int().nonnegative().nullable());
export const date = text.refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date.");

/** Plain object from FormData; keys in `multi` collect every value. Files are ignored. */
export function readForm(fd: FormData, multi: string[] = []) {
  const o: Record<string, string | string[]> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== "string" || multi.includes(k)) continue;
    o[k] = v;
  }
  for (const k of multi) o[k] = fd.getAll(k).filter((v): v is string => typeof v === "string");
  return o;
}
