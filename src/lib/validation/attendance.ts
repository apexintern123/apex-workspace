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

/** Each task must say something real: a few words, not "work" or "calls". */
export const TASK_MIN_WORDS = 4;
export const taskWords = (s: string) => s.trim().split(/\s+/).filter(Boolean);
export const taskIsEnough = (s: string) => {
  const w = taskWords(s);
  return w.length >= TASK_MIN_WORDS && new Set(w.map((x) => x.toLowerCase())).size >= 3; // not "work work work work"
};

/** Today's to-do list, compulsory at clock-in. */
export const clockInSchema = z.object({
  tasks: z
    .array(
      z
        .string()
        .trim()
        .max(200, "Keep each task under 200 characters")
        .refine(taskIsEnough, `Write each task in at least ${TASK_MIN_WORDS} words, for example "Call 5 leads and update the sheet"`),
    )
    .min(1, "Add at least one task for today")
    .max(20, "Up to 20 tasks"),
});
export type ClockInInput = z.infer<typeof clockInSchema>;

/** Finish list, compulsory at clock-out: one yes/no per planned task, plus extra work and a note for the admin. */
export const clockOutSchema = z.object({
  done: z.array(z.boolean()).max(20),
  extra: z.string().trim().max(500).optional().default(""),
  note: z.string().trim().max(1000).optional().default(""),
});
export type ClockOutInput = z.infer<typeof clockOutSchema>;
