import type { PayrollRow } from "./compute";
import type { PaidInfo } from "./runs";

export type SlipData = {
  name: string;
  employeeId: string;
  designation: string;
  department: string;
  /** "December 2026" */
  monthLabel: string;
  joiningDate: string;
  paidDays: number;
  workingDays: number;
  basic: number;
  /** Overtime plus approved expenses. */
  otherEarnings: number;
  otherEarningsNote: string;
  gross: number;
  /** Late cuts, forgotten clock-outs and advance repayments, as actually taken. */
  deductions: number;
  deductionsNote: string;
  net: number;
  paid: PaidInfo | null;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Turns one closed payroll row into the figures printed on the slip. Gross minus deductions always equals net. */
export function buildSlip(row: PayrollRow, monthLabel: string, joiningDate: string, paid: PaidInfo | null, org: { designation?: string; department?: string } = {}): SlipData {
  const gross = r2(row.earned + row.overtime + row.reimbursement);
  const deductions = r2(Math.max(0, gross - row.net));
  const bits = (pairs: [string, number][]) => pairs.filter(([, v]) => v > 0).map(([k]) => k).join(", ");
  return {
    name: row.name,
    employeeId: row.employeeId,
    designation: org.designation ?? "",
    department: org.department ?? "",
    monthLabel,
    joiningDate,
    paidDays: row.payableDays,
    workingDays: row.workingDays,
    basic: row.earned,
    otherEarnings: r2(row.overtime + row.reimbursement),
    otherEarningsNote: bits([["overtime", row.overtime], ["expenses", row.reimbursement]]),
    gross,
    deductions,
    deductionsNote: bits([["late", row.latePenalty], ["missed clock-out", row.missedPenalty ?? 0], ["advance", row.advance ?? 0]]),
    net: row.net,
    paid,
  };
}
