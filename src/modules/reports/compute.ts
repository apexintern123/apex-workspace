import { istDateKey, istMinutesOfDay, secondsBetween, shiftDateKey } from "@/lib/time";
import type { AttendanceSettings } from "@/modules/settings/types";
import type { DayCell, EmployeeReport, LeaveInput, Report, SessionInput, WorkerInput } from "./types";

type Params = {
  from: string;
  to: string;
  workers: WorkerInput[];
  sessions: SessionInput[];
  settings: AttendanceSettings;
  now: Date;
  leaves?: LeaveInput[];
  /** Company holidays: date -> name. Paid, never absent or late. */
  holidays?: Map<string, string>;
};

const dow = (key: string) => new Date(`${key}T00:00:00Z`).getUTCDay();

/**
 * Pure function: turns raw sessions into per-employee, per-day attendance.
 *  - Present: at least one session that day. Late: first clock-in after start time plus grace,
 *    unless the day was forgiven or the person has flexible hours (never late, never absent).
 *  - Leave: approved leave on a working day with no session. It is neither absent nor late.
 *  - Absent: no session on a working day (not a weekly off, after joining, before today).
 *  - Today without a session is "Not yet", never absent. Disabled employees are not marked absent,
 *    because the system does not record when they left.
 */
export function buildReport({ from, to, workers, sessions, settings, now, leaves = [], holidays = new Map() }: Params): Report {
  const todayKey = istDateKey(now);
  const days: string[] = [];
  for (let d = from; d <= to; d = shiftDateKey(d, 1)) days.push(d);

  const [h, m] = settings.lateAfter.split(":").map(Number);
  const startMinutes = h * 60 + m;
  const lateThreshold = startMinutes + settings.graceMinutes;

  const byWorkerDay = new Map<string, SessionInput[]>();
  const nameOf = new Map(workers.map((w) => [w.uid, w]));
  for (const s of sessions) {
    const key = `${s.uid}|${istDateKey(s.clockIn)}`;
    byWorkerDay.set(key, [...(byWorkerDay.get(key) ?? []), s]);
  }

  const employees: EmployeeReport[] = workers.map((worker) => {
    const cells: DayCell[] = days.map((date) => {
      const empty = { firstIn: null, lastOut: null, sessions: 0, seconds: 0, lateByMinutes: 0, note: "" };
      const list = (byWorkerDay.get(`${worker.uid}|${date}`) ?? []).sort((a, b) => a.clockIn.getTime() - b.clockIn.getTime());

      if (list.length > 0) {
        let seconds = 0;
        let note = "";
        for (const s of list) {
          if (s.clockOut && s.durationSeconds !== null) seconds += s.durationSeconds;
          else if (date === todayKey) seconds += secondsBetween(s.clockIn, now);
          else note = "Forgot to clock out";
        }
        const missed = list.some((s) => s.missed === true || (!s.clockOut && date < todayKey));
        const waived = missed && list.filter((s) => s.missed === true || (!s.clockOut && date < todayKey)).every((s) => s.waived === true);
        if (list.some((s) => s.edited)) note = note ? `${note}; edited` : "Edited by admin";
        const firstIn = list[0].clockIn;
        const lastOut = [...list].reverse().find((s) => s.clockOut)?.clockOut ?? null;
        const forgiven = worker.flexible === true || list.some((s) => s.lateExcused);
        const late = !forgiven && istMinutesOfDay(firstIn) > lateThreshold;
        return {
          date,
          status: late ? "LATE" : "PRESENT",
          firstIn,
          lastOut,
          sessions: list.length,
          seconds,
          lateByMinutes: late ? istMinutesOfDay(firstIn) - startMinutes : 0,
          note: missed && !note ? "Forgot to clock out (fixed later)" : note,
          missed,
          waived,
          holiday: holidays.get(date),
        } as DayCell;
      }

      const holiday = holidays.get(date);
      if (date < worker.joiningDate || date > todayKey) return { date, status: "NA", ...empty, holiday } as DayCell;
      if (!worker.active || worker.flexible) return { date, status: "NA", ...empty, holiday } as DayCell;
      if (settings.weeklyOff.includes(dow(date))) return { date, status: "OFF", ...empty, holiday } as DayCell;
      if (holiday) return { date, status: "HOLIDAY", ...empty, holiday } as DayCell;
      const leave = leaves.find((l) => l.uid === worker.uid && l.from <= date && date <= l.to);
      if (leave) return { date, status: "LEAVE", ...empty, leavePaid: leave.paid } as DayCell;
      if (date === todayKey) return { date, status: "NOT_YET", ...empty } as DayCell;
      return { date, status: "ABSENT", ...empty } as DayCell;
    });

    const present = cells.filter((c) => c.status === "PRESENT" || c.status === "LATE").length;
    const late = cells.filter((c) => c.status === "LATE").length;
    const absent = cells.filter((c) => c.status === "ABSENT").length;
    const leave = cells.filter((c) => c.status === "LEAVE").length;
    // Work on a weekly off or a holiday is extra, not part of the expected days.
    const onOffDay = cells.filter((c) => (c.status === "PRESENT" || c.status === "LATE") && (settings.weeklyOff.includes(dow(c.date)) || c.holiday)).length;
    const totalSeconds = cells.reduce((s, c) => s + c.seconds, 0);
    return {
      worker,
      days: cells,
      present,
      late,
      absent,
      leave,
      expectedDays: present - onOffDay + absent + leave,
      sessions: cells.reduce((s, c) => s + c.sessions, 0),
      totalSeconds,
      avgSecondsPerPresentDay: present > 0 ? Math.round(totalSeconds / present) : 0,
    };
  });

  const present = employees.reduce((s, e) => s + e.present, 0);
  const totalSeconds = employees.reduce((s, e) => s + e.totalSeconds, 0);

  return {
    from,
    to,
    days,
    employees,
    totals: {
      sessions: employees.reduce((s, e) => s + e.sessions, 0),
      seconds: totalSeconds,
      present,
      late: employees.reduce((s, e) => s + e.late, 0),
      absent: employees.reduce((s, e) => s + e.absent, 0),
      avgSecondsPerPresentDay: present > 0 ? Math.round(totalSeconds / present) : 0,
    },
    settings,
    todayKey,
    generatedAt: now,
    sessionList: sessions
      .filter((s) => nameOf.has(s.uid))
      .map((s) => ({ ...s, name: nameOf.get(s.uid)!.name, employeeId: nameOf.get(s.uid)!.employeeId, date: istDateKey(s.clockIn) }))
      .sort((a, b) => a.clockIn.getTime() - b.clockIn.getTime()),
  };
}
