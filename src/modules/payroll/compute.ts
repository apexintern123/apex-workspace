import { istDateKey, istMinutesOfDay } from "@/lib/time";
import type { Report } from "@/modules/reports/types";
import { missedOutcomes } from "./missed";
import { PAYROLL_RULES as R } from "./rules";

export type PayrollRow = {
  uid: string;
  name: string;
  employeeId: string;
  active: boolean;
  flexible: boolean;
  salary: number | null;
  workingDays: number;
  /** Full days plus half days counted as 0.5. */
  payableDays: number;
  halfDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  lateSlots: number;
  overtimeSlots: number;
  /** Forgotten clock-outs this month, how many were cut (after the free warning), and the amount. */
  missedCount: number;
  missedPenalized: number;
  missedPenalty: number;
  earned: number;
  latePenalty: number;
  overtime: number;
  /** Approved expense claims paid with this month. Not part of salary. */
  reimbursement: number;
  /** Salary advance cut from this month. */
  advance: number;
  net: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Pure function: turns a month's attendance report plus salaries into pay.
 *  - Day rate = monthly salary / working days in the month (weekly offs excluded).
 *  - Present = 1 day. First clock-in after the half-day time = 0.5 day, no further penalty.
 *  - Late before that: 1% of one day's pay per started 30 minutes after the cutoff.
 *  - Overtime, per full hour at 2% of one day's pay: Mon-Fri after 6:45 pm, Saturday after 2:15 pm,
 *    and every hour worked on a weekly off (Sunday).
 *  - Flexible people are paid every working day from joining until today, with no penalty or overtime.
 *  - Approved paid leave counts as a worked day; unpaid leave is not paid and not absent.
 *  - Approved expense claims are added on top, as reimbursement, in the month they were approved.
 *  - Company holidays are paid days (and still count in the working days, so a full month is the full salary).
 *  - Forgotten clock-out: the first of the month is a warning, each later one costs half a day (unless waived).
 *  - An approved salary advance is cut from the month after it was approved (it can take pay down to zero, not below).
 *  - Forgiven late days are on time. Work on weekly offs is not counted in this version.
 */
export function computePayroll(
  report: Report,
  salaries: Map<string, number | null>,
  reimbursements: Map<string, number> = new Map(),
  advances: Map<string, number> = new Map(),
): PayrollRow[] {
  const off = report.settings.weeklyOff;
  const isOff = (d: string) => off.includes(new Date(`${d}T00:00:00Z`).getUTCDay());
  const workingDates = report.days.filter((d) => !isOff(d));
  const workingDays = workingDates.length;
  const [h, m] = report.settings.lateAfter.split(":").map(Number);
  const cutoff = h * 60 + m + report.settings.graceMinutes;

  return report.employees.map((e) => {
    const salary = salaries.get(e.worker.uid) ?? null;
    let payable = 0;
    let halfDays = 0;
    let paidLeaveDays = 0;
    let unpaidLeaveDays = 0;
    let lateSlots = 0;
    let overtimeSlots = 0;
    // Forgotten clock-outs: not on weekly offs, and not for flexible-hours people.
    const outcomes = e.worker.flexible ? new Map() : missedOutcomes(e.days.filter((c) => !isOff(c.date) && !c.holiday));
    const missedCount = outcomes.size;
    const missedPenalized = [...outcomes.values()].filter((o) => o === "cut").length;

    for (const cell of e.days) {
      const worked = cell.status === "PRESENT" || cell.status === "LATE";
      if (isOff(cell.date)) {
        // Work on a weekly off is all overtime, hour by hour (not for flexible people).
        if (worked && !e.worker.flexible) overtimeSlots += Math.floor(cell.seconds / 60 / R.overtimeSlotMinutes);
        continue;
      }

      if (e.worker.flexible) {
        const eligible = e.worker.active ? cell.date >= e.worker.joiningDate && cell.date <= report.todayKey : worked;
        if (eligible) payable += 1;
        continue;
      }
      // A company holiday is a paid day. Anyone who works on it gets no late cut or overtime for it.
      if (cell.status === "HOLIDAY" || (cell.holiday && worked)) {
        payable += 1;
        continue;
      }
      if (cell.status === "LEAVE") {
        if (cell.leavePaid) {
          payable += 1;
          paidLeaveDays += 1;
        } else unpaidLeaveDays += 1;
        continue;
      }
      if (!worked || !cell.firstIn) continue;

      if (cell.status === "LATE" && istMinutesOfDay(cell.firstIn) > R.halfDayAfterMinutes) {
        payable += 0.5;
        halfDays += 1;
      } else {
        payable += 1;
        if (cell.status === "LATE") lateSlots += Math.ceil((istMinutesOfDay(cell.firstIn) - cutoff) / R.slotMinutes);
      }

      if (cell.lastOut) {
        const outMinutes = istDateKey(cell.lastOut) === cell.date ? istMinutesOfDay(cell.lastOut) : 1440;
        const isSaturday = new Date(`${cell.date}T00:00:00Z`).getUTCDay() === 6;
        const after = isSaturday ? R.saturdayOvertimeAfterMinutes : R.overtimeAfterMinutes;
        if (outMinutes > after) overtimeSlots += Math.floor((outMinutes - after) / R.overtimeSlotMinutes);
      }
    }

    const base = salary ?? 0;
    const dayRate = workingDays > 0 ? base / workingDays : 0;
    const earned = round2(dayRate * payable);
    const latePenalty = round2((dayRate * R.latePenaltyPercent * lateSlots) / 100);
    const overtime = round2((dayRate * R.overtimePercent * overtimeSlots) / 100);
    const missedPenalty = round2(dayRate * R.missedClockOutPenaltyDays * missedPenalized);
    return {
      uid: e.worker.uid,
      name: e.worker.name,
      employeeId: e.worker.employeeId,
      active: e.worker.active,
      flexible: e.worker.flexible === true,
      salary,
      workingDays,
      payableDays: payable,
      halfDays,
      paidLeaveDays,
      unpaidLeaveDays,
      lateSlots,
      overtimeSlots,
      missedCount,
      missedPenalized,
      missedPenalty,
      earned,
      latePenalty,
      overtime,
      reimbursement: round2(reimbursements.get(e.worker.uid) ?? 0),
      advance: round2(advances.get(e.worker.uid) ?? 0),
      net: round2(Math.max(0, earned - latePenalty - missedPenalty + overtime - (advances.get(e.worker.uid) ?? 0)) + (reimbursements.get(e.worker.uid) ?? 0)),
    };
  });
}
