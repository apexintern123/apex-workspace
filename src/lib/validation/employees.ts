import { z } from "zod";

export const approveSchema = z.object({
  role: z.enum(["worker", "admin"], { message: "Choose a role" }),
  employeeId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{2,20}$/, "Employee ID must be 2 to 20 letters, numbers or hyphens")
    .transform((s) => s.toUpperCase()),
  designation: z.string().trim().min(1, "Designation is required").max(80),
  department: z.string().trim().min(1, "Department is required").max(80),
  phone: z.string().trim().max(20, "Phone number is too long").default(""),
});
export type ApproveInput = z.infer<typeof approveSchema>;

export const statusSchema = z.object({
  status: z.enum(["active", "inactive"], { message: "Invalid status" }),
});

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  phone: z.string().trim().max(20, "Phone number is too long"),
  designation: z.string().trim().min(1, "Designation is required").max(80),
  department: z.string().trim().min(1, "Department is required").max(80),
  joiningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid joining date"),
  hourlyRate: z.number().min(0, "Hourly rate can't be negative").max(1_000_000).nullable(),
  monthlySalary: z.number().min(0, "Monthly salary can't be negative").max(100_000_000).nullable(),
});
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
