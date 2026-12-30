import { z } from "zod";
import { DEPARTMENTS, isDirector } from "@/lib/org";

const department = z.enum(DEPARTMENTS, { message: "Choose a department" });
const designation = z.string().trim().max(80).default("");

export const approveSchema = z
  .object({
    role: z.enum(["worker", "hr", "admin"], { message: "Choose a role" }),
    department: department.or(z.literal("")).default(""),
    designation,
  })
  // Everyone belongs to a department, except administrators and directors.
  .refine((v) => v.role === "admin" || v.department !== "" || isDirector(v.designation), { message: "Choose a department", path: ["department"] });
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
  department: department.or(z.literal("")).default(""),
  designation,
});

export const salarySchema = z.object({
  monthlySalary: z.number().min(0, "Salary can't be negative").max(100_000_000).nullable(),
});
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
