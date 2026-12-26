import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date");

export const createLeaveSchema = z.object({
  from: date,
  to: date,
  reason: z.string().trim().min(3, "Say why you need leave").max(300, "Keep it under 300 characters"),
});
export type CreateLeaveInput = z.infer<typeof createLeaveSchema>;

export const decideLeaveSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  /** Only used when approving: is the leave paid? */
  paid: z.boolean().optional(),
  note: z.string().trim().max(300).optional(),
});
