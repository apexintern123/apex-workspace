import { describe, expect, it, vi } from "vitest";
import { rupeesInWords } from "@/lib/money";
import { buildSlip } from "@/modules/payroll/slip";
import type { PayrollRow } from "@/modules/payroll/compute";

vi.mock("server-only", () => ({}));

const row = (over: Partial<PayrollRow> = {}): PayrollRow => ({
  uid: "u1", name: "Asha Rao", employeeId: "EMP-010", active: true, flexible: false, salary: 27_000, workingDays: 27, payableDays: 26.5,
  halfDays: 1, paidLeaveDays: 0, unpaidLeaveDays: 0, lateSlots: 2, overtimeSlots: 3, missedCount: 2, missedPenalized: 1, missedPenalty: 500,
  earned: 26_500, latePenalty: 20, overtime: 30, reimbursement: 450, advance: 5_000, net: 21_460, ...over,
});

describe("amount in words", () => {
  it("uses Indian grouping", () => {
    expect(rupeesInWords(0)).toBe("Rupees Zero Only");
    expect(rupeesInWords(21)).toBe("Rupees Twenty One Only");
    expect(rupeesInWords(12_345)).toBe("Rupees Twelve Thousand Three Hundred Forty Five Only");
    expect(rupeesInWords(1_00_000)).toBe("Rupees One Lakh Only");
    expect(rupeesInWords(2_50_75_000)).toBe("Rupees Two Crore Fifty Lakh Seventy Five Thousand Only");
    expect(rupeesInWords(1999.5)).toBe("Rupees One Thousand Nine Hundred Ninety Nine and Fifty Paise Only");
  });
});

describe("salary slip figures", () => {
  it("gross minus deductions equals net", () => {
    const s = buildSlip(row(), "December 2026", "2026-12-01", null);
    expect(s.gross).toBe(26_980);
    expect(s.deductions).toBe(5_520);
    expect(s.gross - s.deductions).toBe(s.net);
    expect(s.otherEarnings).toBe(480);
    expect(s.deductionsNote).toBe("late, missed clock-out, advance");
  });
  it("when deductions exceed pay, only what was actually taken is shown", () => {
    const s = buildSlip(row({ earned: 1_000, overtime: 0, reimbursement: 0, latePenalty: 0, missedPenalty: 0, advance: 5_000, net: 0 }), "December 2026", "2026-12-01", null);
    expect(s.gross).toBe(1_000);
    expect(s.deductions).toBe(1_000);
  });
});

describe("pdf", () => {
  it("renders a one-page slip from the template", async () => {
    const { renderSlip } = await import("@/modules/payroll/server/slip-pdf");
    const bytes = await renderSlip(buildSlip(row(), "December 2026", "2026-12-01", { date: "2027-01-01", mode: "bank", byName: "HR" }));
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    if (process.env.SLIP_OUT) (await import("node:fs")).writeFileSync(process.env.SLIP_OUT, bytes);
  });
});
