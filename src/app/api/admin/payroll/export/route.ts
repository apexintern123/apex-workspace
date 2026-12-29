import { z } from "zod";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { MONTH_RE } from "@/modules/payroll/month";
import { PAY_MODE_LABEL } from "@/modules/payroll/runs";
import { loadPayroll } from "@/modules/payroll/server/data";

export const dynamic = "force-dynamic";

const cell = (v: string | number) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formulas
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// Administrators and HR can download. Only administrators can change salaries.
export function GET(req: Request) {
  return handle(async () => {
    await requireStaffApi();
    const { month } = z.object({ month: z.string().regex(MONTH_RE) }).parse(Object.fromEntries(new URL(req.url).searchParams));
    const { rows, run } = await loadPayroll(month);
    if (!rows) throw new ApiError(503, "Payroll could not be calculated. Try again in a few minutes.");

    const lines: (string | number)[][] = [
      ["Employee ID", "Name", "Monthly salary", "Working days", "Payable days", "Paid leave days", "Unpaid leave days", "Late steps", "Late deduction", "Overtime hours", "Overtime pay", "Missed clock-outs", "Missed clock-out cut", "Expenses reimbursed", "Advance cut", "Net pay", "Paid on", "Paid by", "Notes"],
      ...rows.map((r) => [
        r.employeeId, r.name, r.salary ?? "", r.workingDays, r.payableDays, r.paidLeaveDays, r.unpaidLeaveDays, r.lateSlots, r.latePenalty, r.overtimeSlots, r.overtime, r.missedCount, r.missedPenalty, r.reimbursement, r.advance, r.net, run?.paid[r.uid]?.date ?? "", run?.paid[r.uid] ? PAY_MODE_LABEL[run.paid[r.uid].mode] : "",
        r.salary === null ? "Salary not set" : r.flexible ? "Flexible hours" : "",
      ]),
    ];
    const csv = "\uFEFF" + lines.map((l) => l.map(cell).join(",")).join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="payroll-${month}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
