import { z } from "zod";
import { PAY_MODES } from "@/modules/payroll/runs";

export const markPaidSchema = z.object({
  /** One person, or everyone not yet marked paid. */
  uid: z.string().min(1).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the payment date"),
  mode: z.enum(PAY_MODES, { message: "Choose how it was paid" }),
});
