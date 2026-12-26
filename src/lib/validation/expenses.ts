import { z } from "zod";

export const EXPENSE_CATEGORIES = ["Fuel / travel", "Food", "Stay", "Supplies", "Other"] as const;

export const createExpenseSchema = z.object({
  amount: z.number({ message: "Enter the amount" }).positive("Amount must be more than 0").max(1_000_000, "That amount looks too high"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date of the expense"),
  category: z.enum(EXPENSE_CATEGORIES, { message: "Choose a category" }),
  note: z.string().trim().min(3, "Say what it was for").max(300, "Keep it under 300 characters"),
});
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;

export const decideExpenseSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(300).optional(),
});
