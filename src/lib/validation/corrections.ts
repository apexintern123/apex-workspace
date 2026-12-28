import { z } from "zod";

export const createCorrectionSchema = z.object({
  attendanceId: z.string().min(1),
  /** The real clock-out time that day, IST, like "18:30". */
  clockOut: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter the time you left"),
  note: z.string().trim().min(3, "Say what happened").max(300, "Keep it under 300 characters"),
});
export type CreateCorrectionInput = z.infer<typeof createCorrectionSchema>;

export const decideCorrectionSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    /** Approving only: also waive the penalty for this forgotten clock-out. */
    waive: z.boolean().optional(),
    note: z.string().trim().max(300).default(""),
  })
  .refine((v) => v.decision === "approve" || v.note.length >= 3, { message: "Write the reason for rejecting", path: ["note"] })
  .refine((v) => !v.waive || v.note.length >= 3, { message: "Write the reason for waiving the penalty", path: ["note"] });

export const waiveSchema = z.object({ reason: z.string().trim().min(3, "Write the reason").max(300) });
