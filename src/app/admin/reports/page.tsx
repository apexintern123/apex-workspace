import Link from "next/link";
import { Download } from "lucide-react";
import { requireStaffPage } from "@/lib/auth/guards";
import { listEmployees } from "@/modules/employees/server/service";
import { loadReport, MAX_RANGE_DAYS } from "@/modules/reports/server/data";
import { computeKpi, KPI_WEIGHTS, type KpiBand } from "@/modules/reports/kpi";
import { PageHeader } from "@/components/layout/PageHeader";
import { btn, card, input } from "@/components/ui/styles";
import { daysInRange, formatDuration, istDateKey, monthStartKey, shiftDateKey, weekStartKey } from "@/lib/time";

const BAND_STYLE: Record<KpiBand, string> = {
  Excellent: "bg-emerald-50 text-emerald-700",
  Good: "bg-sky-50 text-sky-700",
  "Needs improvement": "bg-amber-50 text-amber-800",
  Poor: "bg-red-50 text-red-700",
};
const pct = (p: number | null) => (p === null ? "no data" : `${Math.round(p * 100)}%`);

type Search = { from?: string; to?: string; emp?: string };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function ReportsPage(props: { searchParams: Promise<Search> }) {
  const searchParams = await props.searchParams;
  await requireStaffPage();

  const today = istDateKey(new Date());
  let from = searchParams.from && DATE.test(searchParams.from) ? searchParams.from : monthStartKey(today);
  let to = searchParams.to && DATE.test(searchParams.to) ? searchParams.to : today;
  if (from > to) [from, to] = [to, from];
  const clamped = daysInRange(from, to) > MAX_RANGE_DAYS;
  if (clamped) from = shiftDateKey(to, -(MAX_RANGE_DAYS - 1));
  const emp = searchParams.emp ?? "";

  const [employees, { report, truncated, indexMissing }] = await Promise.all([
    listEmployees(),
    loadReport({ from, to, uid: emp || undefined }),
  ]);
  const workers = employees.filter((e) => e.role !== "admin").sort((a, b) => a.name.localeCompare(b.name));

  const lastMonthEnd = shiftDateKey(monthStartKey(today), -1);
  const presets = [
    { label: "This week", from: weekStartKey(today), to: today },
    { label: "Last week", from: shiftDateKey(weekStartKey(today), -7), to: shiftDateKey(weekStartKey(today), -1) },
    { label: "This month", from: monthStartKey(today), to: today },
    { label: "Last month", from: monthStartKey(lastMonthEnd), to: lastMonthEnd },
  ];
  const empQuery = emp ? `&emp=${encodeURIComponent(emp)}` : "";
  const exportHref = (format: "xlsx" | "csv") => `/api/admin/reports/export?from=${from}&to=${to}${empQuery}&format=${format}`;

  const metrics = report
    ? [
        { label: "Total sessions", value: String(report.totals.sessions) },
        { label: "Total hours", value: formatDuration(report.totals.seconds) },
        { label: "Avg hours per present day", value: formatDuration(report.totals.avgSecondsPerPresentDay) },
        { label: "Present days", value: String(report.totals.present) },
        { label: "Late days", value: String(report.totals.late) },
        { label: "Absent days", value: String(report.totals.absent) },
      ]
    : [];

  return (
    <>
      <PageHeader title="Reports" description="Who was present, late or absent on each day, and how long they worked." />

      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {presets.map((p) => (
          <Link
            key={p.label}
            href={`/admin/reports?from=${p.from}&to=${p.to}${empQuery}`}
            className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium ${
              p.from === from && p.to === to ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            {p.label}
          </Link>
        ))}
      </div>

      <form action="/admin/reports" className={`${card} mb-4 grid gap-3 p-4 sm:grid-cols-4`}>
        <label className="text-sm text-slate-600">
          From
          <input type="date" name="from" defaultValue={from} className={`${input} mt-1`} />
        </label>
        <label className="text-sm text-slate-600">
          To
          <input type="date" name="to" defaultValue={to} className={`${input} mt-1`} />
        </label>
        <label className="text-sm text-slate-600">
          Employee
          <select name="emp" defaultValue={emp} className={`${input} mt-1`}>
            <option value="">All employees</option>
            {workers.map((w) => (
              <option key={w.uid} value={w.uid}>
                {w.name} ({w.employeeId})
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={`${btn.primary} sm:self-end`}>
          Apply filters
        </button>
      </form>

      {clamped && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Reports cover at most {MAX_RANGE_DAYS} days, so the start date was moved to {from}.
        </p>
      )}

      {indexMissing && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Reports need the database indexes. Deploy them once (see the README), wait a couple of minutes, then reload.
        </p>
      )}
      {truncated && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          That range has too many sessions to report. Choose a shorter range or one employee.
        </p>
      )}

      {report && !truncated && (
        <>
          <div className="mb-5 grid gap-2 sm:grid-cols-2">
            <a href={exportHref("xlsx")} className={btn.primary}>
              <Download className="h-4 w-4" aria-hidden /> Download Excel report
            </a>
            <a href={exportHref("csv")} className={btn.ghost}>
              <Download className="h-4 w-4" aria-hidden /> Download CSV
            </a>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {metrics.map((m) => (
              <div key={m.label} className={`${card} p-4`}>
                <p className="text-sm text-slate-500">{m.label}</p>
                <p className="mt-1 text-xl font-semibold text-navy-900">{m.value}</p>
              </div>
            ))}
          </div>

          <h2 className="mb-3 mt-8 text-sm font-semibold text-navy-900">Employee-wise</h2>
          {report.employees.length === 0 ? (
            <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No employees to report on.</p>
          ) : (
            <ul className={`${card} divide-y divide-slate-200`}>
              {report.employees.map((e) => {
                const kpi = computeKpi(e, report.sessionList);
                return (
                <li key={e.worker.uid} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/admin/employees/${e.worker.uid}`} className="block truncate text-sm font-medium text-navy-900">
                        {e.worker.name} <span className="font-normal text-slate-400">· {e.worker.employeeId}</span>
                      </Link>
                      <p className="text-sm text-slate-500">
                        {e.present} present · {e.late} late · {e.absent} absent
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-navy-900">{formatDuration(e.totalSeconds)}</p>
                  </div>
                  <div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-navy-900">KPI {kpi.score === null ? "not available yet" : `${kpi.score} / 100`}</p>
                      {kpi.band && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${BAND_STYLE[kpi.band]}`}>{kpi.band}</span>}
                    </div>
                    <p className="mt-1 text-slate-600">
                      Tasks {kpi.tasksDone} of {kpi.tasksPlanned} done ({pct(kpi.tasksPart)}, {KPI_WEIGHTS.tasks} pts) · On-time attendance {pct(kpi.attendancePart)} ({KPI_WEIGHTS.attendance} pts) · To-do list entered {pct(kpi.listsPart)} ({KPI_WEIGHTS.lists} pts)
                    </p>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-xs text-slate-400">
            Late means arriving after {report.settings.lateAfter} plus {report.settings.graceMinutes} minutes. Change this in Settings.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            KPI: tasks done {KPI_WEIGHTS.tasks}, on-time attendance {KPI_WEIGHTS.attendance}, to-do list entered {KPI_WEIGHTS.lists}. 90+ excellent, 75 to 89 good, 60 to 74 needs improvement, below 60 poor. Only tasks marked at clock-out count.
          </p>
        </>
      )}
    </>
  );
}
