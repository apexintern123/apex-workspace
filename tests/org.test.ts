import { describe, expect, it } from "vitest";
import { approveSchema, updateEmployeeSchema } from "@/lib/validation/employees";
import { DEPARTMENTS, DESIGNATIONS } from "@/lib/org";
import { buildSlip } from "@/modules/payroll/slip";

describe("departments and designations", () => {
  it("every department has designation suggestions", () => {
    for (const d of DEPARTMENTS) expect(DESIGNATIONS[d].length).toBeGreaterThan(0);
  });

  it("approval needs a department for employees and HR, not for administrators", () => {
    expect(approveSchema.safeParse({ role: "worker" }).success).toBe(false);
    expect(approveSchema.safeParse({ role: "worker", department: "Marketing" }).success).toBe(false);
    expect(approveSchema.parse({ role: "hr", department: "HR", designation: "Head" }).designation).toBe("Head");
    expect(approveSchema.safeParse({ role: "admin" }).success).toBe(true);
    // directors work across the company, so no department is needed
    expect(approveSchema.safeParse({ role: "worker", designation: "Director" }).success).toBe(true);
    expect(approveSchema.safeParse({ role: "worker", designation: "Sales Director" }).success).toBe(false);
  });

  it("the designation is optional and free text", () => {
    const r = updateEmployeeSchema.parse({ name: "Asha", joiningDate: "2027-01-05", department: "AI" });
    expect(r.designation).toBe("");
    expect(updateEmployeeSchema.parse({ name: "Asha", joiningDate: "2027-01-05", department: "", designation: "Founder's Office" }).designation).toBe("Founder's Office");
  });

  it("the salary slip carries them", () => {
    const row = { uid: "u", name: "Asha", employeeId: "EMP-001", payableDays: 26, workingDays: 26, earned: 1000, overtime: 0, reimbursement: 0, net: 1000, latePenalty: 0, missedPenalty: 0, advance: 0 } as never;
    const s = buildSlip(row, "December 2026", "2026-12-01", null, { designation: "Graphic Designer", department: "Digital Marketing & Graphics" });
    expect([s.designation, s.department]).toEqual(["Graphic Designer", "Digital Marketing & Graphics"]);
    expect(buildSlip(row, "December 2026", "2026-12-01", null).designation).toBe("");
  });
});
