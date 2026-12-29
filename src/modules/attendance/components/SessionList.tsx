import { formatDuration, formatIstDay, formatIstTime } from "@/lib/time";
import type { SessionRow } from "../types";
import { TaskSummary } from "./TaskSummary";

export function SessionList({
  rows,
  indexMissing,
}: {
  rows: SessionRow[];
  indexMissing: boolean;
}) {
  if (indexMissing) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        History needs a one-time database index. Ask your administrator to
        deploy it (see the README), then reload.
      </p>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
        No attendance yet. Your sessions will appear here after you clock in.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {rows.map((r) => {
        const inAt = new Date(r.clockInAt);
        return (
          <li key={r.id} className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-navy-900">
                  {formatIstDay(inAt)}
                </p>
                <p className="text-sm text-slate-500">
                  {formatIstTime(inAt)} to{" "}
                  {r.clockOutAt ? formatIstTime(new Date(r.clockOutAt)) : "now"}
                </p>
              </div>
              {r.status === "COMPLETED" && r.durationSeconds !== null ? (
                <p className="text-sm font-semibold text-navy-900">
                  {formatDuration(r.durationSeconds)}
                </p>
              ) : (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                  In progress
                </span>
              )}
            </div>
            <TaskSummary row={r} />
          </li>
        );
      })}
    </ul>
  );
}
