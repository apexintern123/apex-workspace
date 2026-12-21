import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildReport } from "@/modules/reports/compute";
import { reportToCsv } from "@/modules/reports/csv";
import { reportToWorkbook } from "@/modules/reports/excel";
import { DEFAULT_SETTINGS } from "@/modules/settings/types";

const NOW = new Date("2026-12-17T15:00:00+05:30");
const report = buildReport({
  from: "2026-12-14",
  to: "2026-12-17",
  workers: [{ uid: "u1", name: "Asha", employeeId: "EMP-001", joiningDate: "2026-12-01", active: true }],
  sessions: [
    {
      uid: "u1",
      clockIn: new Date("2026-12-14T09:00:00+05:30"),
      clockOut: new Date("2026-12-14T17:30:00+05:30"),
      durationSeconds: 8.5 * 3600,
      edited: false,
    },
  ],
  settings: DEFAULT_SETTINGS,
  now: NOW,
});

describe("exports", () => {
  it("CSV has no department column and keeps columns aligned", () => {
    const lines = reportToCsv(report).replace(/^\uFEFF/, "").trim().split("\n");
    const header = lines[0].split(",");
    expect(header.slice(0, 4)).toEqual(["Date", "Employee ID", "Name", "Status"]);
    expect(header).not.toContain("Department");
    expect(lines[1].split(",").length).toBe(header.length);
  });

  it("Excel builds with the expected headers and values", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await reportToWorkbook(report)) as never);
    const summary = wb.getWorksheet("Summary")!;
    expect(summary.getRow(7).values).toEqual([undefined, "Employee ID", "Name", "Working days", "Present", "Late", "Absent", "Total hours", "Avg hours / present day", "Sessions"]);
    expect(summary.getRow(8).getCell(1).value).toBe("EMP-001");
    expect(summary.getRow(8).getCell(4).value).toBe(1); // present
    const daily = wb.getWorksheet("Daily report")!;
    const dh = daily.getRow(1).values as unknown[];
    expect(dh.slice(1, 6)).toEqual(["Date", "Day", "Employee ID", "Name", "Status"]);
    expect(dh).not.toContain("Department");
  });
});
