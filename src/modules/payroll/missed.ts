import { PAYROLL_RULES as R } from "./rules";

export type MissedOutcome = "warning" | "cut" | "waived";

/**
 * Forgotten clock-outs in ONE month, oldest first: the first is a warning, later ones are cut by half a day,
 * unless waived. A waived day still uses up its place in the count (so it can't give a second free warning).
 */
export function missedOutcomes(days: { date: string; missed?: boolean; waived?: boolean }[]): Map<string, MissedOutcome> {
  const out = new Map<string, MissedOutcome>();
  let n = 0;
  for (const d of [...days].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!d.missed) continue;
    n += 1;
    out.set(d.date, n <= R.missedClockOutFreePerMonth ? "warning" : d.waived ? "waived" : "cut");
  }
  return out;
}
