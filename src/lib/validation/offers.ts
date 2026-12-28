import { z } from "zod";

export const offerSchema = z.object({
  candidateName: z.string().trim().min(2, "Enter the person's name").max(80),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]).default(""),
  designation: z.string().trim().min(2, "Enter the designation").max(80),
  department: z.string().trim().max(60).default(""),
  workLocation: z.string().trim().min(2, "Enter the work location").max(80),
  reportingTo: z.string().trim().max(80).default(""),
  monthlySalary: z.number().min(1, "Enter the monthly salary").max(10_000_000),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the joining date"),
  workingHours: z.string().trim().min(2, "Enter the working hours").max(80),
  probationMonths: z.number().int().min(0).max(12),
  noticeDays: z.number().int().min(0).max(180),
});
export type OfferFields = z.infer<typeof offerSchema>;

/** A drawn signature: a small PNG as a data URL. */
export const signatureSchema = z.object({
  signature: z
    .string()
    .startsWith("data:image/png;base64,", "Sign in the box first")
    .max(150_000, "That signature is too large, clear it and sign again"),
});
