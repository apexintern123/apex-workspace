import { formatDuration, formatIstTime } from "@/lib/time";
import type { DayStatus, Report } from "./types";

export const STATUS_LABEL: Record<DayStatus, string> = {
  PRESENT: "Present",
  LATE: "Late",
  ABSENT: "Absent",
  OFF: "Week off",
  NOT_YET: "Not yet in",
  NA: "Not applicable",
};

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One row per employee per day. A BOM at the start makes Excel read it as UTF-8. */
export function reportToCsv(report: Report): string {
  const rows: (string | number)[][] = [
    ["Date", "Employee ID", "Name", "Department", "Status", "First in", "Last out", "Sessions", "Hours", "Worked", "Late by (min)", "Note"],
  ];
  for (const e of report.employees) {
    for (const d of e.days) {
      if (d.status === "NA") continue;
      rows.push([
        d.date,
        e.worker.employeeId,
        e.worker.name,
        e.worker.department,
        STATUS_LABEL[d.status],
        d.firstIn ? formatIstTime(d.firstIn) : "",
        d.lastOut ? formatIstTime(d.lastOut) : "",
        d.sessions || "",
        d.seconds ? (d.seconds / 3600).toFixed(2) : "",
        d.seconds ? formatDuration(d.seconds) : "",
        d.lateByMinutes || "",
        d.note,
      ]);
    }
  }
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
