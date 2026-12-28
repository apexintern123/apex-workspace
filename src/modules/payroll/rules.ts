/**
 * Payroll rules (from management). Times are IST minutes since midnight.
 * Late cutoff itself comes from Settings (start time plus grace, 10:15 today).
 */
export const PAYROLL_RULES = {
  /** Each started block of this many minutes after the cutoff costs one penalty step. */
  slotMinutes: 30,
  /** Percent of ONE DAY'S PAY taken per late step. */
  latePenaltyPercent: 1,
  /** First clock-in after this time counts as a half day instead (1:00 pm). */
  halfDayAfterMinutes: 13 * 60,
  /** Clocking out after this time earns overtime (7:00 pm). */
  overtimeAfterMinutes: 19 * 60,
  /** Percent of ONE DAY'S PAY added per full overtime block. */
  overtimePercent: 1,
  /** Forgotten clock-outs per month that only get a warning (the first one). */
  missedClockOutFreePerMonth: 1,
  /** Days of pay cut for each forgotten clock-out after the free ones (owner: half a day). */
  missedClockOutPenaltyDays: 0.5,
} as const;
