import { z } from "zod";

const istLocal = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Enter a valid date and time");
const reason = z.string().trim().min(5, "Please give a reason (at least 5 characters)").max(300);

export const editSessionSchema = z.object({
  clockIn: istLocal,
  clockOut: z.union([istLocal, z.literal("")]).optional(),
  reason,
});
export type EditSessionInput = z.infer<typeof editSessionSchema>;

export const addSessionSchema = z.object({
  uid: z.string().min(1, "Choose an employee"),
  clockIn: istLocal,
  clockOut: istLocal,
  reason,
});
export type AddSessionInput = z.infer<typeof addSessionSchema>;
