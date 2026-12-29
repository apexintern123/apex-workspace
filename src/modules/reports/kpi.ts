import { istDateKey } from "@/lib/time";
import type { EmployeeReport, SessionInput } from "./types";

/** KPI weights, out of 100. Tasks matter most; attendance and filling the list are smaller parts. */
export const KPI_WEIGHTS = { tasks: 70, attendance: 20, lists: 10 } as const;

export type KpiBand = "Excellent" | "Good" | "Needs improvement" | "Poor";

export type Kpi = {
  /** 0 to 100, or null when there is nothing to score yet. */
  score: number | null;
  band: KpiBand | null;
  tasksPlanned: number;
  tasksDone: number;
  /** Each part is 0 to 1, or null when it has no data in the range. */
  tasksPart: number | null;
  attendancePart: number | null;
  listsPart: number | null;
};

export const bandFor = (score: number): KpiBand => (score >= 90 ? "Excellent" : score >= 75 ? "Good" : score >= 60 ? "Needs improvement" : "Poor");

/**
 * Pure function. KPI = 70% tasks done of tasks planned + 20% on-time attendance + 10% days a to-do list was entered.
 * A part with no data (for example no tasks marked yet) is left out and the other weights are scaled up to fill the 100.
 * Only tasks that have been marked at clock-out count; today's open session is not held against anyone.
 */
export function computeKpi(e: EmployeeReport, sessions: Pick<SessionInput, "uid" | "clockIn" | "tasks">[]): Kpi {
  const mine = sessions.filter((s) => s.uid === e.worker.uid);
  let tasksPlanned = 0;
  let tasksDone = 0;
  const listDays = new Set<string>();
  for (const s of mine) {
    if (!s.tasks || s.tasks.length === 0) continue;
    listDays.add(istDateKey(s.clockIn));
    for (const t of s.tasks) {
      if (t.done === null) continue;
      tasksPlanned += 1;
      if (t.done) tasksDone += 1;
    }
  }

  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const tasksPart = tasksPlanned > 0 ? tasksDone / tasksPlanned : null;
  const denom = e.expectedDays - e.leave;
  const attendancePart = denom > 0 ? clamp((denom - e.absent - e.late) / denom) : null;
  const listsPart = e.present > 0 ? clamp(listDays.size / e.present) : null;

  const parts: [number | null, number][] = [
    [tasksPart, KPI_WEIGHTS.tasks],
    [attendancePart, KPI_WEIGHTS.attendance],
    [listsPart, KPI_WEIGHTS.lists],
  ];
  const used = parts.filter(([p]) => p !== null) as [number, number][];
  const totalWeight = used.reduce((s, [, w]) => s + w, 0);
  const score = totalWeight > 0 ? Math.round((used.reduce((s, [p, w]) => s + p * w, 0) / totalWeight) * 100) : null;

  return { score, band: score === null ? null : bandFor(score), tasksPlanned, tasksDone, tasksPart, attendancePart, listsPart };
}
