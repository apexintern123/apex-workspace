import { z } from "zod";
import { DETAIL_FIELDS } from "./content";

/** Built from the field list in content.ts, so the form and the server checks always agree. */
export const detailsSchema = z.object(
  Object.fromEntries(
    DETAIL_FIELDS.map((f) => [
      f.key,
      z
        .string()
        .trim()
        .max(f.type === "textarea" ? 300 : 80, "Too long")
        .transform((v) => (f.upper ? v.toUpperCase() : v))
        .refine((v) => v !== "" || !f.required, `${f.label} is required`)
        .refine((v) => v === "" || !f.pattern || new RegExp(f.pattern).test(v), f.patternMessage ?? `Check ${f.label}`),
    ]),
  ),
);
export type OnboardingDetails = Record<string, string>;

export const documentSchema = z.object({
  key: z.string().min(1).max(30),
  name: z.string().trim().min(1).max(120),
  mime: z.enum(["image/jpeg", "image/png", "application/pdf"], { message: "Upload a photo (JPG or PNG) or a PDF" }),
  data: z.string().min(1, "Choose a file"),
});

export const signOfferSchema = z.object({ signature: z.string().startsWith("data:image/png;base64,", "Sign in the box first").max(150_000) });
export const quizSchema = z.object({ answers: z.array(z.number().int().min(0).max(9)).max(50) });
export const changesSchema = z.object({ note: z.string().trim().min(3, "Say what needs fixing").max(300) });
