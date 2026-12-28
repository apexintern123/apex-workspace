import { z } from "zod";

export const holidaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"),
  name: z.string().trim().min(2, "Enter the holiday name").max(80, "Keep it under 80 characters"),
});
