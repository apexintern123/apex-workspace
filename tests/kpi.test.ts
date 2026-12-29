import { describe, expect, it } from "vitest";
import { computeKpi } from "@/modules/reports/kpi";
import type { EmployeeReport } from "@/modules/reports/types";

const emp = (over: Partial<EmployeeReport> = {}) =>
  ({ worker: { uid: "u1" }, present: 25, late: 2, absent: 0, leave: 0, expectedDays: 25, ...over }) as unknown as EmployeeReport;
const day = (d: string, done: (boolean | null)[]) => ({ uid: "u1", clockIn: new Date(`${d}T05:00:00Z`), tasks: done.map((x) => ({ done: x })) });

describe("kpi", () => {
  it("80% tasks, 20% attendance", () => {
    // 4 of 5 tasks = 64, 23 of 25 on time = 18.4 -> 82.4
    const k = computeKpi(emp(), [day("2026-12-01", [true, true, true, true, false])]);
    expect(k.tasksPlanned).toBe(5);
    expect(k.tasksDone).toBe(4);
    expect(k.score).toBe(82);
    expect(k.band).toBe("Good");
  });

  it("open (unmarked) tasks are not counted, and missing parts are left out", () => {
    const k = computeKpi(emp({ present: 1, late: 0, expectedDays: 1 }), [day("2026-12-01", [null, null])]);
    expect(k.tasksPart).toBeNull();
    expect(k.score).toBe(100); // attendance perfect, tasks not scored yet
  });

  it("a person with no data has no score", () => {
    expect(computeKpi(emp({ present: 0, late: 0, expectedDays: 0 }), []).score).toBeNull();
  });

  it("bands", () => {
    expect(computeKpi(emp({ present: 10, late: 0, expectedDays: 10 }), [day("2026-12-01", [true, false, false, false])]).band).toBe("Poor");
  });
});
