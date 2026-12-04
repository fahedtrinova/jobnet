import { z } from "zod";

/** Form rules for E1 pages. Pure, so unit tests and server actions share them. */

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

export const fullNameSchema = z.string().trim().min(2).max(100);

export const employerSchema = z.object({
  name: z.string().trim().min(2).max(200),
  country: z.enum(["JO", "AE"]),
  industry: optionalText(100),
  website: optionalText(200).refine(
    (v) => v === null || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v),
    "website must be an http(s) address",
  ),
});

export type EmployerInput = z.infer<typeof employerSchema>;

/** The first field that failed, for one clear error message. */
export function firstBadField(error: z.ZodError): string {
  return String(error.issues[0]?.path[0] ?? "form");
}

/** Reads a text field from FormData ('' if missing or not text). */
export function text(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
}
