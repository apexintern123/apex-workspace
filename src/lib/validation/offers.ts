import { z } from "zod";
import { DEPARTMENTS } from "@/modules/offers/departments";

const base = z.object({
  candidateName: z.string().trim().min(2, "Enter the person's name").max(80),
  // The Google account the employee will sign in with; the portal matches the letter to them by this address.
  email: z.string().trim().toLowerCase().email("Enter the Google email the employee will sign in with"),
  employmentType: z.enum(["fulltime", "internship"]).default("fulltime"),
  designation: z.string().trim().max(80).default(""),
  department: z.enum(DEPARTMENTS, { message: "Choose a department" }),
  workLocation: z.string().trim().min(2, "Enter the work location").max(80),
  reportingTo: z.string().trim().max(120).default(""),
  /** Monthly salary, or the monthly stipend for an internship (0 means unpaid). */
  monthlySalary: z.number().min(0).max(10_000_000),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the start date"),
  workingHours: z.string().trim().min(2, "Enter the working hours").max(80),
  internshipMonths: z.number().int().min(0).max(24).default(0),
  probationMonths: z.number().int().min(0).max(12).default(0),
  noticeDays: z.number().int().min(0).max(180).default(0),
});

/** Internships have a duration and no probation or notice period; full-time jobs are the other way round. */
export const offerSchema = base
  .superRefine((v, ctx) => {
    if (v.employmentType === "internship") {
      if (v.internshipMonths < 1) ctx.addIssue({ code: "custom", path: ["internshipMonths"], message: "Enter how many months the internship lasts" });
    } else if (v.monthlySalary < 1) {
      ctx.addIssue({ code: "custom", path: ["monthlySalary"], message: "Enter the monthly salary" });
    }
  })
  .transform((v) => (v.employmentType === "internship" ? { ...v, probationMonths: 0, noticeDays: 0 } : { ...v, internshipMonths: 0 }));
export type OfferFields = z.infer<typeof offerSchema>;

