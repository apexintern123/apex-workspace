import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { loadReport } from "@/modules/reports/server/data";
import { computePayroll, type PayrollRow } from "../compute";
import { monthRange } from "../month";

/** Administrators only: callers must check. Reads salaries, which nobody else may see. */
export async function loadPayroll(month: string): Promise<{ rows: PayrollRow[] | null; truncated: boolean; indexMissing: boolean }> {
  const { from, to } = monthRange(month);
  const [{ report, truncated, indexMissing }, users] = await Promise.all([loadReport({ from, to }), adminDb().collection("users").get()]);
  if (!report || truncated) return { rows: null, truncated, indexMissing };

  const salaries = new Map<string, number | null>(
    users.docs.map((d) => [d.id, typeof d.data().monthlySalary === "number" ? (d.data().monthlySalary as number) : null]),
  );
  // Active people always; people who left only if they earned something this month.
  const rows = computePayroll(report, salaries).filter((r) => r.active || r.payableDays > 0);
  return { rows, truncated: false, indexMissing: false };
}
