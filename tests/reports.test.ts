import { describe, expect, it } from "vitest";
import { buildReport } from "@/modules/reports/compute";
import type { SessionInput, WorkerInput } from "@/modules/reports/types";
import { DEFAULT_SETTINGS } from "@/modules/settings/types";

// 2026-12-14 is a Monday, 2026-12-20 a Sunday. "Today" in these tests is Thursday the 17th, 15:00 IST.
const NOW = new Date("2026-12-17T15:00:00+05:30");
const at = (day: string, time: string) => new Date(`${day}T${time}:00+05:30`);

const worker = (over: Partial<WorkerInput> = {}): WorkerInput => ({
  uid: "u1",
  name: "Asha",
  employeeId: "EMP-001",
  joiningDate: "2026-12-01",
  active: true,
  ...over,
});

const session = (day: string, inT: string, outT: string | null, over: Partial<SessionInput> = {}): SessionInput => {
  const clockIn = at(day, inT);
  const clockOut = outT ? at(day, outT) : null;
  return {
    uid: "u1",
    clockIn,
    clockOut,
    durationSeconds: clockOut ? Math.round((clockOut.getTime() - clockIn.getTime()) / 1000) : null,
    edited: false,
    ...over,
  };
};

const run = (workers: WorkerInput[], sessions: SessionInput[], from = "2026-12-14", to = "2026-12-20") =>
  buildReport({ from, to, workers, sessions, settings: DEFAULT_SETTINGS, now: NOW });

const statuses = (r: ReturnType<typeof run>) => r.employees[0].days.map((d) => d.status);

describe("buildReport", () => {
  it("marks present, late, absent, today and future correctly", () => {
    const r = run(
      [worker()],
      [
        session("2026-12-14", "09:30", "18:00"), // Mon on time
        session("2026-12-15", "10:16", "18:00"), // Tue just past 10:00 + 15 min grace -> late
        // Wed 16th: nothing -> absent
      ],
    );
    expect(statuses(r)).toEqual(["PRESENT", "LATE", "ABSENT", "NOT_YET", "NA", "NA", "NA"]);
  });

  it("allows the grace period", () => {
    const r = run([worker()], [session("2026-12-14", "10:15", "18:00")]);
    expect(r.employees[0].days[0].status).toBe("PRESENT");
    const late = run([worker()], [session("2026-12-14", "10:16", "18:00")]);
    expect(late.employees[0].days[0].status).toBe("LATE");
    expect(late.employees[0].days[0].lateByMinutes).toBe(16);
  });

  it("never marks weekly off days absent", () => {
    const r = run([worker()], [], "2026-12-13", "2026-12-13"); // Sunday
    expect(statuses(r)).toEqual(["OFF"]);
  });

  it("ignores days before the joining date", () => {
    const r = run([worker({ joiningDate: "2026-12-16" })], [], "2026-12-14", "2026-12-16");
    expect(statuses(r)).toEqual(["NA", "NA", "ABSENT"]);
  });

  it("never marks disabled employees absent", () => {
    const r = run([worker({ active: false })], [], "2026-12-14", "2026-12-16");
    expect(statuses(r)).toEqual(["NA", "NA", "NA"]);
  });

  it("adds up several sessions in one day", () => {
    const r = run([worker()], [session("2026-12-14", "09:00", "13:00"), session("2026-12-14", "14:00", "18:00")]);
    const day = r.employees[0].days[0];
    expect(day.sessions).toBe(2);
    expect(day.seconds).toBe(8 * 3600);
    expect(day.firstIn).toEqual(at("2026-12-14", "09:00"));
    expect(day.lastOut).toEqual(at("2026-12-14", "18:00"));
  });

  it("counts an open session today up to now", () => {
    const r = run([worker()], [session("2026-12-17", "09:00", null)]);
    const today = r.employees[0].days[3];
    expect(today.status).toBe("PRESENT");
    expect(today.seconds).toBe(6 * 3600);
  });

  it("flags an old open session instead of counting hours", () => {
    const r = run([worker()], [session("2026-12-14", "09:00", null)]);
    const day = r.employees[0].days[0];
    expect(day.seconds).toBe(0);
    expect(day.note).toMatch(/forgot to clock out/i);
  });

  it("flags edited sessions", () => {
    const r = run([worker()], [session("2026-12-14", "09:00", "17:00", { edited: true })]);
    expect(r.employees[0].days[0].note).toMatch(/edited/i);
  });

  it("totals match the per-employee numbers", () => {
    const r = run(
      [worker(), worker({ uid: "u2", name: "Ravi", employeeId: "EMP-002" })],
      [
        session("2026-12-14", "09:00", "17:00"),
        session("2026-12-14", "09:00", "15:00", { uid: "u2" }),
      ],
    );
    expect(r.totals.sessions).toBe(2);
    expect(r.totals.seconds).toBe(14 * 3600);
    expect(r.totals.present).toBe(2);
    expect(r.totals.avgSecondsPerPresentDay).toBe(7 * 3600);
  });

  it("counts a session on its clock-in day only", () => {
    const r = run([worker()], [session("2026-12-14", "23:00", "23:50")]);
    expect(r.employees[0].days[0].sessions).toBe(1);
    expect(r.employees[0].days[1].sessions).toBe(0);
  });
});

describe("late forgiveness and flexible hours", () => {
  it("a forgiven day is present, not late", () => {
    const r = run([worker()], [session("2026-12-14", "11:00", "18:00", { lateExcused: true })]);
    expect(r.employees[0].days[0].status).toBe("PRESENT");
    expect(r.employees[0].late).toBe(0);
  });

  it("flexible people are never late or absent, and hours still count", () => {
    const r = run([worker({ flexible: true })], [session("2026-12-14", "16:00", "17:00")]);
    const days = r.employees[0].days;
    expect(days[0].status).toBe("PRESENT");
    expect(days[0].seconds).toBe(3600);
    expect(days[2].status).toBe("NA"); // Wed with no session is not absent
    expect(r.employees[0].absent).toBe(0);
  });
});
