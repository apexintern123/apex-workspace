import { z } from "zod";

export const createAdvanceSchema = z.object({
  amount: z.number({ message: "Enter the amount" }).positive("Amount must be more than 0").max(10_000_000, "That amount looks too high"),
  reason: z.string().trim().min(3, "Say why you need it").max(300, "Keep it under 300 characters"),
});
export type CreateAdvanceInput = z.infer<typeof createAdvanceSchema>;

export const decideAdvanceSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(300).optional(),
});
