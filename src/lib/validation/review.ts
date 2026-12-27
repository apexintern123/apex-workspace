import { z } from "zod";

/** HR's opinion on a request. A "no" needs a reason so the admin can talk it through with HR. */
export const hrReviewSchema = z
  .object({
    recommend: z.boolean(),
    note: z.string().trim().max(300, "Keep it under 300 characters").default(""),
  })
  .refine((v) => v.recommend || v.note.length >= 3, { message: "Write the reason for not approving", path: ["note"] });
export type HrReviewInput = z.infer<typeof hrReviewSchema>;
