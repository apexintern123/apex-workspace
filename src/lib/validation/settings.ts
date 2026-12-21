import { z } from "zod";

export const settingsSchema = z.object({
  lateAfter: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid start time"),
  graceMinutes: z.number().int("Grace period must be a whole number").min(0).max(180, "Grace period can be at most 180 minutes"),
  weeklyOff: z.array(z.number().int().min(0).max(6)).max(7),
});
