import { describe, expect, it } from "vitest";
import { buildReport } from "@/modules/reports/compute";
import { computePayroll } from "@/modules/payroll/compute";
import type { SessionInput, WorkerInput } from "@/modules/reports/types";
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
const pay = (w: WorkerInput, sessions: SessionInput[], salary: number | null = SALARY) => {
  const report = buildReport({ from: "2026-12-01", to: "2026-12-31", workers: [w], sessions, settings: DEFAULT_SETTINGS, now: NOW });
  return computePayroll(report, new Map([[w.uid, salary]]))[0];
};
const everyWorkingDay = (inT: string, outT: string) =>
  Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`)
    .filter((d) => new Date(`${d}T00:00:00Z`).getUTCDay() !== 0)
    .map((d) => session(d, inT, outT));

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

  it("adds 1% per full 30 minutes after 7:00 pm", () => {
    const r = pay(worker(), [session("2026-12-01", "09:30", "20:10")]); // 70 min -> 2 blocks
    expect(r.overtimeSlots).toBe(2);
    expect(r.overtime).toBe(20);
    expect(pay(worker(), [session("2026-12-01", "09:30", "19:29")]).overtimeSlots).toBe(0);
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
