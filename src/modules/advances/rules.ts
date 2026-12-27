/** Salary advance rules (from the owner, 2026-12-27). */
export const ADVANCE_RULES = {
  /** Only people who have been with the company this many months can ask. */
  minMonthsOfService: 3,
  // Exception: everyone on the team on 2026-12-27 has users/{uid}.advanceOpenFromStart = true and can ask now.
  /** The most one advance can be, as a multiple of the monthly salary. Not confirmed by the owner: change here. */
  maxSalaryMultiple: 1,
} as const;

/** "2026-12-22" plus 3 months is "2027-03-22". The day is kept, or clamped to the month's last day. */
export function addMonthsToDateKey(dateKey: string, months: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = total % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** First day this person can ask for an advance. */
export const advanceEligibleFrom = (joiningDate: string) => addMonthsToDateKey(joiningDate, ADVANCE_RULES.minMonthsOfService);

/** The payroll month an advance approved on this day is cut from: always the next month. */
export function deductionMonth(approvedOn: string): string {
  return addMonthsToDateKey(`${approvedOn.slice(0, 7)}-01`, 1).slice(0, 7);
}

export const maxAdvance = (monthlySalary: number) => Math.floor(monthlySalary * ADVANCE_RULES.maxSalaryMultiple);
