import ExcelJS from "exceljs";
import { BRAND } from "@/config/brand";
import { formatDuration, formatIst, formatIstTime } from "@/lib/time";
import { STATUS_LABEL } from "./csv";
import type { DayStatus, Report } from "./types";

const NAVY = "FF0F1A2E";
const FILL: Partial<Record<DayStatus, string>> = {
  PRESENT: "FFD1FAE5",
  LATE: "FFFEF3C7",
  ABSENT: "FFFEE2E2",
  OFF: "FFE2E8F0",
};
const LETTER: Record<DayStatus, string> = { PRESENT: "P", LATE: "L", ABSENT: "A", OFF: "W", NOT_YET: "?", NA: "-" };
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const solid = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const hours = (seconds: number) => Math.round((seconds / 3600) * 100) / 100;
const weekday = (key: string) => WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()];

function styleHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = solid(NAVY);
  row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  row.height = 28;
}

export async function reportToWorkbook(report: Report): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = `${BRAND.productName} (${BRAND.parentBrand})`;
  wb.created = report.generatedAt;

  const s = report.settings;
  const offNames = s.weeklyOff.map((d) => WEEKDAYS[d]).join(", ") || "none";

  // ---- Summary ----
  const sum = wb.addWorksheet("Summary", { views: [{ showGridLines: false }] });
  sum.getCell("A1").value = `${BRAND.productName}: Attendance report`;
  sum.getCell("A1").font = { bold: true, size: 16, color: { argb: NAVY } };
  sum.getCell("A2").value = `Period: ${report.from} to ${report.to} (IST)`;
  sum.getCell("A3").value = `Late = first clock-in after ${s.lateAfter} + ${s.graceMinutes} min grace. Weekly off: ${offNames}.`;
  sum.getCell("A4").value = `Generated ${formatIst(report.generatedAt)} IST. Absent = no session on a working day after joining.`;
  sum.getCell("A5").value = "Hours count completed sessions (an open session counts only if it is today).";
  [2, 3, 4, 5].forEach((r) => (sum.getCell(`A${r}`).font = { color: { argb: "FF475569" } }));

  const head = sum.getRow(7);
  head.values = ["Employee ID", "Name", "Department", "Working days", "Present", "Late", "Absent", "Total hours", "Avg hours / present day", "Sessions"];
  styleHeader(head);
  report.employees.forEach((e, i) => {
    sum.getRow(8 + i).values = [
      e.worker.employeeId, e.worker.name, e.worker.department, e.expectedDays, e.present, e.late, e.absent,
      hours(e.totalSeconds), hours(e.avgSecondsPerPresentDay), e.sessions,
    ];
  });
  const totalRow = sum.getRow(8 + report.employees.length);
  totalRow.values = [
    "", "Total", "", "", report.totals.present, report.totals.late, report.totals.absent,
    hours(report.totals.seconds), hours(report.totals.avgSecondsPerPresentDay), report.totals.sessions,
  ];
  totalRow.font = { bold: true };
  totalRow.border = { top: { style: "thin" } };
  [8, 9].forEach((c) => (sum.getColumn(c).numFmt = "0.00"));
  sum.columns.forEach((c, i) => (c.width = [14, 24, 18, 14, 10, 8, 8, 12, 20, 10][i]));

  // ---- Attendance grid ----
  const grid = wb.addWorksheet("Attendance grid", { views: [{ state: "frozen", xSplit: 2, ySplit: 3 }] });
  grid.getCell("A1").value = "P = present   L = late   A = absent   W = week off   ? = not clocked in yet today   - = not applicable (before joining, future, or disabled)";
  grid.getCell("A1").font = { color: { argb: "FF475569" } };
  const gh = grid.getRow(3);
  gh.values = ["Employee ID", "Name", ...report.days.map((d) => `${d.slice(8)}\n${weekday(d)}`), "Present", "Late", "Absent", "Hours"];
  styleHeader(gh);
  report.employees.forEach((e, i) => {
    const row = grid.getRow(4 + i);
    row.values = [e.worker.employeeId, e.worker.name, ...e.days.map((d) => LETTER[d.status]), e.present, e.late, e.absent, hours(e.totalSeconds)];
    e.days.forEach((d, j) => {
      const c = row.getCell(3 + j);
      c.alignment = { horizontal: "center" };
      const fill = FILL[d.status];
      if (fill) c.fill = solid(fill);
    });
  });
  grid.getColumn(1).width = 14;
  grid.getColumn(2).width = 24;
  report.days.forEach((_, j) => (grid.getColumn(3 + j).width = 5));
  [0, 1, 2, 3].forEach((k) => (grid.getColumn(3 + report.days.length + k).width = 9));
  grid.getColumn(3 + report.days.length + 3).numFmt = "0.00";

  // ---- Daily report ----
  const daily = wb.addWorksheet("Daily report", { views: [{ state: "frozen", ySplit: 1 }] });
  const dh = daily.getRow(1);
  dh.values = ["Date", "Day", "Employee ID", "Name", "Department", "Status", "First in", "Last out", "Sessions", "Hours", "Worked", "Late by (min)", "Note"];
  styleHeader(dh);
  let n = 2;
  for (const e of report.employees) {
    for (const d of e.days) {
      if (d.status === "NA") continue;
      const row = daily.getRow(n++);
      row.values = [
        d.date, weekday(d.date), e.worker.employeeId, e.worker.name, e.worker.department, STATUS_LABEL[d.status],
        d.firstIn ? formatIstTime(d.firstIn) : "", d.lastOut ? formatIstTime(d.lastOut) : "", d.sessions || "",
        d.seconds ? hours(d.seconds) : "", d.seconds ? formatDuration(d.seconds) : "", d.lateByMinutes || "", d.note,
      ];
      const fill = FILL[d.status];
      if (fill) row.getCell(6).fill = solid(fill);
    }
  }
  daily.getColumn(10).numFmt = "0.00";
  daily.columns.forEach((c, i) => (c.width = [12, 7, 13, 24, 16, 12, 10, 10, 9, 8, 10, 12, 32][i]));
  daily.autoFilter = { from: "A1", to: "M1" };

  // ---- Sessions ----
  const ses = wb.addWorksheet("Sessions", { views: [{ state: "frozen", ySplit: 1 }] });
  const sh = ses.getRow(1);
  sh.values = ["Date", "Employee ID", "Name", "Clock in (IST)", "Clock out (IST)", "Hours", "Duration", "Edited by admin"];
  styleHeader(sh);
  report.sessionList.forEach((x, i) => {
    ses.getRow(2 + i).values = [
      x.date, x.employeeId, x.name, formatIst(x.clockIn), x.clockOut ? formatIst(x.clockOut) : "Open",
      x.durationSeconds !== null ? hours(x.durationSeconds) : "", x.durationSeconds !== null ? formatDuration(x.durationSeconds) : "",
      x.edited ? "Yes" : "",
    ];
  });
  ses.getColumn(6).numFmt = "0.00";
  ses.columns.forEach((c, i) => (c.width = [12, 13, 24, 22, 22, 8, 10, 15][i]));
  ses.autoFilter = { from: "A1", to: "H1" };

  return Buffer.from(await wb.xlsx.writeBuffer());
}
