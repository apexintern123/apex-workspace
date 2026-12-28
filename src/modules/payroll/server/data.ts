import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { advanceDeductionsForMonth } from "@/modules/advances/server/service";
import { reimbursementsForMonth } from "@/modules/expenses/server/service";
import { loadReport } from "@/modules/reports/server/data";
import { computePayroll, type PayrollRow } from "../compute";
import { monthRange } from "../month";
import type { PayrollRun } from "../runs";
import { getRun } from "./runs";

/** Live figures, ignoring any closed run. Used to close a month. */
export async function loadLivePayroll(month: string) {
  return calculate(month);
}

/**
 * Administrators and HR only: callers must check. Reads salaries.
 * A closed month returns its frozen figures, so later changes can't alter what was paid.
 */
export async function loadPayroll(month: string): Promise<{ rows: PayrollRow[] | null; truncated: boolean; indexMissing: boolean; run: PayrollRun | null }> {
  const run = await getRun(month);
  if (run) return { rows: run.rows, truncated: false, indexMissing: false, run };
  return { ...(await calculate(month)), run: null };
}

async function calculate(month: string): Promise<{ rows: PayrollRow[] | null; truncated: boolean; indexMissing: boolean }> {
  const { from, to } = monthRange(month);
  const [{ report, truncated, indexMissing }, users, reimbursements, advances] = await Promise.all([
    loadReport({ from, to }),
    adminDb().collection("users").get(),
    reimbursementsForMonth(month),
    advanceDeductionsForMonth(month),
  ]);
  if (!report || truncated) return { rows: null, truncated, indexMissing };

  const salaries = new Map<string, number | null>(
    users.docs.map((d) => [d.id, typeof d.data().monthlySalary === "number" ? (d.data().monthlySalary as number) : null]),
  );
  // Active people always; people who left only if they earned something this month.
  const rows = computePayroll(report, salaries, reimbursements, advances).filter((r) => r.active || r.payableDays > 0 || r.reimbursement > 0);
  return { rows, truncated: false, indexMissing: false };
}
