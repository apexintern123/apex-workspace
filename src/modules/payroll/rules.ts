/**
 * Payroll rules (from management). Times are IST minutes since midnight.
 * Late cutoff itself comes from Settings (start time plus grace, 10:15 today).
 */
export const PAYROLL_RULES = {
  /** Each started block of this many minutes after the cutoff costs one penalty step. */
  slotMinutes: 30,
  /** Percent of the MONTHLY salary taken per late step. */
  latePenaltyPercent: 1,
  /** First clock-in after this time counts as a half day instead (1:00 pm). */
  halfDayAfterMinutes: 13 * 60,
  /** Clocking out after this time earns overtime (7:00 pm). */
  overtimeAfterMinutes: 19 * 60,
  /** Percent of the MONTHLY salary added per full overtime block. */
  overtimePercent: 1,
} as const;
