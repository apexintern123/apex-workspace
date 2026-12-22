import { z } from "zod";

export const approveSchema = z.object({
  role: z.enum(["worker", "hr", "admin"], { message: "Choose a role" }),
});
export type ApproveInput = z.infer<typeof approveSchema>;

export const roleSchema = z.object({
  role: z.enum(["worker", "hr", "admin"], { message: "Choose a role" }),
});

export const flexibleSchema = z.object({ flexible: z.boolean() });

export const statusSchema = z.object({
  status: z.enum(["active", "inactive"], { message: "Invalid status" }),
});

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid joining date"),
});

export const salarySchema = z.object({
  monthlySalary: z.number().min(0, "Salary can't be negative").max(100_000_000).nullable(),
});
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
