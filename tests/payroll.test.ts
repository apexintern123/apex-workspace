import { describe, expect, it } from "vitest";
import { buildReport } from "@/modules/reports/compute";
import { computePayroll } from "@/modules/payroll/compute";
import type { LeaveInput, SessionInput, WorkerInput } from "@/modules/reports/types";
import { DEFAULT_SETTINGS } from "@/modules/settings/types";

// December 2026: 31 days, 4 Sundays (6, 13, 20, 27) -> 27 working days. "Today" is the 31st, so the month is complete.
const NOW = new Date("2026-12-31T20:00:00+05:30");
const at = (day: string, time: string) => new Date(`${day}T${time}:00+05:30`);
const SALARY = 27_000; // day rate 1,000, 1% of a day = 10

const worker = (over: Partial<WorkerInput> = {}): WorkerInput => ({
  uid: "u1", name: "Asha", employeeId: "EMP-001", joiningDate: "2026-12-01", active: true, ...over,
});
const session = (day: string, inT: string, outT: string, over: Partial<SessionInput> = {}): SessionInput => {
  const clockIn = at(day, inT);
  const clockOut = at(day, outT);
  return { uid: "u1", clockIn, clockOut, durationSeconds: Math.round((clockOut.getTime() - clockIn.getTime()) / 1000), edited: false, ...over };
};
const pay = (
  w: WorkerInput,
  sessions: SessionInput[],
  salary: number | null = SALARY,
  extra: { leaves?: LeaveInput[]; reimbursement?: number; advance?: number; holidays?: Map<string, string> } = {},
) => {
  const report = buildReport({ from: "2026-12-01", to: "2026-12-31", workers: [w], sessions, settings: DEFAULT_SETTINGS, now: NOW, leaves: extra.leaves, holidays: extra.holidays });
  return computePayroll(report, new Map([[w.uid, salary]]), new Map([[w.uid, extra.reimbursement ?? 0]]), new Map([[w.uid, extra.advance ?? 0]]))[0];
};
const everyWorkingDay = (inT: string, outT: string) =>
  Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`)
    .filter((d) => new Date(`${d}T00:00:00Z`).getUTCDay() !== 0)
    // Saturday is a half day that finishes at 2:00 pm, so nobody stays past 2:15 and earns overtime by accident.
    .map((d) => session(d, inT, new Date(`${d}T00:00:00Z`).getUTCDay() === 6 ? "14:00" : outT));

describe("payroll", () => {
  it("pays full salary for full attendance, no late or overtime", () => {
    const r = pay(worker(), everyWorkingDay("09:30", "18:00"));
    expect(r.workingDays).toBe(27);
    expect(r.payableDays).toBe(27);
    expect(r.net).toBe(27_000);
  });

  it("pays per working day: 20 of 27 days", () => {
    const r = pay(worker(), everyWorkingDay("09:30", "18:00").slice(0, 20));
    expect(r.earned).toBe(20_000);
    expect(r.net).toBe(20_000);
  });

  it("takes 1% per started 30 minutes after 10:15", () => {
    // 10:16 -> 1 step, 10:46 -> 2 steps, 12:59 -> 6 steps = 9 steps of 1% of a day
    const r = pay(worker(), [session("2026-12-01", "10:16", "18:00"), session("2026-12-02", "10:46", "18:00"), session("2026-12-03", "12:59", "18:00")]);
    expect(r.lateSlots).toBe(1 + 2 + 6);
    expect(r.latePenalty).toBe(90);
  });

  it("10:45 is exactly one step, 10:15 sharp is on time", () => {
    expect(pay(worker(), [session("2026-12-01", "10:45", "18:00")]).lateSlots).toBe(1);
    expect(pay(worker(), [session("2026-12-01", "10:15", "18:00")]).lateSlots).toBe(0);
  });

  it("after 1:00 pm is a half day with no further penalty", () => {
    const r = pay(worker(), [session("2026-12-01", "13:30", "18:00")]);
    expect(r.payableDays).toBe(0.5);
    expect(r.halfDays).toBe(1);
    expect(r.latePenalty).toBe(0);
    expect(r.earned).toBe(500);
  });

  it("adds 2% per full hour after 6:45 pm on weekdays", () => {
    const r = pay(worker(), [session("2026-12-01", "09:30", "20:50")]); // 125 min after 6:45 -> 2 hours
    expect(r.overtimeSlots).toBe(2);
    expect(r.overtime).toBe(40);
    expect(pay(worker(), [session("2026-12-01", "09:30", "19:44")]).overtimeSlots).toBe(0);
    expect(pay(worker(), [session("2026-12-01", "09:30", "19:45")]).overtimeSlots).toBe(1);
  });

  it("Saturday overtime starts after 2:15 pm, per full hour", () => {
    const sat = "2026-12-05";
    expect(pay(worker(), [session(sat, "10:00", "14:15")]).overtimeSlots).toBe(0);
    expect(pay(worker(), [session(sat, "10:00", "15:15")]).overtimeSlots).toBe(1);
    expect(pay(worker(), [session(sat, "10:00", "16:40")]).overtimeSlots).toBe(2);
  });

  it("Sunday work is all overtime, per full hour, and earns no day's pay", () => {
    const r = pay(worker(), [session("2026-12-06", "10:00", "14:30")]); // 4.5 h -> 4
    expect(r.overtimeSlots).toBe(4);
    expect(r.overtime).toBe(80);
    expect(r.payableDays).toBe(0);
    expect(pay(worker({ flexible: true }), [session("2026-12-06", "10:00", "14:30")]).overtimeSlots).toBe(0);
  });

  it("a forgiven late day has no penalty and no half day", () => {
    const r = pay(worker(), [session("2026-12-01", "13:30", "18:00", { lateExcused: true })]);
    expect(r.payableDays).toBe(1);
    expect(r.latePenalty).toBe(0);
  });

  it("flexible people get every working day, no penalty, no overtime", () => {
    const r = pay(worker({ flexible: true }), [session("2026-12-01", "16:00", "21:00")]);
    expect(r.payableDays).toBe(27);
    expect(r.latePenalty).toBe(0);
    expect(r.overtime).toBe(0);
    expect(r.net).toBe(27_000);
  });

  it("does not count Sundays and shows no pay without a salary", () => {
    const r = pay(worker(), [session("2026-12-06", "09:30", "18:00")]); // a Sunday
    expect(r.payableDays).toBe(0);
    expect(pay(worker(), everyWorkingDay("09:30", "18:00"), null).net).toBe(0);
  });
});

const dayOfMonth = (x: SessionInput) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "numeric" }).format(x.clockIn));

describe("leave and expenses in payroll", () => {
  const days = everyWorkingDay("09:30", "18:00");

  it("paid leave counts as a worked day, and is not absent", () => {
    // Work every day except the 14th and 15th, which are paid leave
    const sessions = days.filter((x) => ![14, 15].includes(dayOfMonth(x)));
    const r = pay(worker(), sessions, SALARY, { leaves: [{ uid: "u1", from: "2026-12-14", to: "2026-12-15", paid: true }] });
    expect(r.paidLeaveDays).toBe(2);
    expect(r.payableDays).toBe(27);
    expect(r.net).toBe(27_000);
  });

  it("unpaid leave is not paid but is not absent either", () => {
    const sessions = days.filter((x) => dayOfMonth(x) !== 14);
    const report = buildReport({
      from: "2026-12-01", to: "2026-12-31", workers: [worker()], sessions, settings: DEFAULT_SETTINGS, now: NOW,
      leaves: [{ uid: "u1", from: "2026-12-14", to: "2026-12-14", paid: false }],
    });
    const e = report.employees[0];
    expect(e.absent).toBe(0);
    expect(e.leave).toBe(1);
    expect(computePayroll(report, new Map([["u1", SALARY]]))[0].net).toBe(26_000);
  });

  it("a day worked during leave is just present", () => {
    const r = pay(worker(), [session("2026-12-14", "09:30", "18:00")], SALARY, { leaves: [{ uid: "u1", from: "2026-12-14", to: "2026-12-14", paid: false }] });
    expect(r.payableDays).toBe(1);
    expect(r.unpaidLeaveDays).toBe(0);
  });

  it("leave on a Sunday changes nothing", () => {
    const r = pay(worker(), [], SALARY, { leaves: [{ uid: "u1", from: "2026-12-06", to: "2026-12-06", paid: true }] });
    expect(r.paidLeaveDays).toBe(0);
  });

  it("approved expenses are added on top and are not salary", () => {
    const r = pay(worker(), days, SALARY, { reimbursement: 450.5 });
    expect(r.net).toBe(27_450.5);
    expect(r.reimbursement).toBe(450.5);
  });

  it("expenses are paid even when attendance gave no salary", () => {
    const r = pay(worker(), [], SALARY, { reimbursement: 300 });
    expect(r.net).toBe(300);
  });

  it("a salary advance is cut from pay and shown separately", () => {
    const r = pay(worker(), everyWorkingDay("09:30", "18:00"), SALARY, { advance: 5_000 });
    expect(r.advance).toBe(5_000);
    expect(r.net).toBe(22_000);
  });

  it("an advance never takes pay below zero and does not touch expenses", () => {
    const r = pay(worker(), [], SALARY, { advance: 5_000, reimbursement: 300 });
    expect(r.net).toBe(300);
  });

  describe("forgotten clock-outs", () => {
    // A forgotten clock-out has a clock-in but no clock-out, flagged as missed.
    const missed = (day: string, over: Partial<SessionInput> = {}): SessionInput => ({
      uid: "u1", clockIn: at(day, "09:30"), clockOut: null, durationSeconds: null, edited: false, missed: true, ...over,
    });

    it("the first one in a month is only a warning", () => {
      const r = pay(worker(), [missed("2026-12-01")]);
      expect(r.missedCount).toBe(1);
      expect(r.missedPenalized).toBe(0);
      expect(r.net).toBe(1_000);
    });

    it("the second and later ones cost half a day each", () => {
      const r = pay(worker(), [missed("2026-12-01"), missed("2026-12-02"), missed("2026-12-03")]);
      expect(r.missedCount).toBe(3);
      expect(r.missedPenalized).toBe(2);
      expect(r.missedPenalty).toBe(1_000);
      expect(r.net).toBe(3_000 - 1_000);
    });

    it("a waived one costs nothing but still uses up the count", () => {
      const r = pay(worker(), [missed("2026-12-01"), missed("2026-12-02", { waived: true }), missed("2026-12-03")]);
      expect(r.missedPenalized).toBe(1);
      expect(r.missedPenalty).toBe(500);
    });

    it("a corrected one keeps its flag, so the penalty stays", () => {
      const fixed = (day: string) => session(day, "09:30", "18:00", { missed: true });
      const r = pay(worker(), [fixed("2026-12-01"), fixed("2026-12-02")]);
      expect(r.missedPenalized).toBe(1);
    });

    it("flexible people and Sundays are exempt", () => {
      expect(pay(worker({ flexible: true }), [missed("2026-12-01"), missed("2026-12-02")]).missedPenalty).toBe(0);
      expect(pay(worker(), [missed("2026-12-01"), missed("2026-12-06")]).missedPenalty).toBe(0);
    });

    it("an old session left open also counts as missed, without a flag", () => {
      const open = (day: string): SessionInput => ({ uid: "u1", clockIn: at(day, "09:30"), clockOut: null, durationSeconds: null, edited: false });
      expect(pay(worker(), [open("2026-12-01"), open("2026-12-02")]).missedPenalized).toBe(1);
    });
  });

  describe("company holidays", () => {
    const xmas = new Map([["2026-12-25", "Christmas"]]); // a Friday
    const allButXmas = () => everyWorkingDay("09:30", "18:00").filter((x) => x.clockIn.toISOString() !== at("2026-12-25", "09:30").toISOString());

    it("a holiday is a paid day: full salary without working it, and not absent", () => {
      const w = worker();
      const withHoliday = pay(w, allButXmas(), SALARY, { holidays: xmas });
      expect(withHoliday.net).toBe(27_000);
      expect(pay(w, allButXmas()).net).toBe(26_000); // without the holiday it is just an absence
    });

    it("working on a holiday gives no late cut and no overtime, and no extra pay", () => {
      const sessions = [...allButXmas(), session("2026-12-25", "12:00", "21:00")];
      const r = pay(worker(), sessions, SALARY, { holidays: xmas });
      expect(r.latePenalty).toBe(0);
      expect(r.overtime).toBe(0);
      expect(r.net).toBe(27_000);
    });

    it("leave on a holiday does not use up the leave", () => {
      const noEve = allButXmas().filter((x) => x.clockIn.toISOString() !== at("2026-12-24", "09:30").toISOString());
      const r = pay(worker(), noEve, SALARY, { holidays: xmas, leaves: [{ uid: "u1", from: "2026-12-24", to: "2026-12-25", paid: false }] });
      expect(r.unpaidLeaveDays).toBe(1); // only the 24th; the 25th is the holiday
    });

    it("a holiday on a Sunday changes nothing", () => {
      const r = pay(worker(), everyWorkingDay("09:30", "18:00"), SALARY, { holidays: new Map([["2026-12-06", "Test"]]) });
      expect(r.net).toBe(27_000);
    });

    it("people who had not joined yet are not paid for earlier holidays", () => {
      const r = pay(worker({ joiningDate: "2026-12-28" }), [], SALARY, { holidays: xmas });
      expect(r.payableDays).toBe(0);
    });
  });
});
