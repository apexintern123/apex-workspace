import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/guards";
import { listAttendance } from "@/modules/attendance/server/admin";
import { listEmployees } from "@/modules/employees/server/service";
import { AdminSessionList } from "@/modules/attendance/components/AdminSessionList";
import { PageHeader } from "@/components/layout/PageHeader";
import { btn, card, input } from "@/components/ui/styles";
import { formatDuration, istDateKey, monthStartKey, shiftDateKey, weekStartKey } from "@/lib/time";

type Search = { from?: string; to?: string; emp?: string };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function AdminAttendancePage(props: { searchParams: Promise<Search> }) {
  const searchParams = await props.searchParams;
  await requireStaffPage();

  const today = istDateKey(new Date());
  let from = searchParams.from && DATE.test(searchParams.from) ? searchParams.from : today;
  let to = searchParams.to && DATE.test(searchParams.to) ? searchParams.to : from;
  if (from > to) [from, to] = [to, from];
  const emp = searchParams.emp ?? "";

  const [employees, result] = await Promise.all([
    listEmployees(),
    listAttendance({ from, to, uid: emp || undefined }),
  ]);
  const workers = employees.filter((e) => e.role !== "admin").sort((a, b) => a.name.localeCompare(b.name));

  const yesterday = shiftDateKey(today, -1);
  const presets = [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: yesterday, to: yesterday },
    { label: "This week", from: weekStartKey(today), to: today },
    { label: "This month", from: monthStartKey(today), to: today },
  ];
  const href = (f: string, t: string) =>
    `/admin/attendance?from=${f}&to=${t}${emp ? `&emp=${encodeURIComponent(emp)}` : ""}`;

  return (
    <>
      <PageHeader title="Attendance" description="Review sessions and correct mistakes. Every correction is logged with a reason." />

      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {presets.map((p) => {
          const active = p.from === from && p.to === to;
          return (
            <Link
              key={p.label}
              href={href(p.from, p.to)}
              className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium ${
                active ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              {p.label}
            </Link>
          );
        })}
      </div>

      <form action="/admin/attendance" className={`${card} mb-4 grid gap-3 p-4 sm:grid-cols-4`}>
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

      {result.indexMissing ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Filtering by employee needs a database index. Deploy it once (see the README), wait a couple of minutes, then reload.
        </p>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-600">
            {result.rows.length} {result.rows.length === 1 ? "session" : "sessions"} · {formatDuration(result.totalSeconds)} completed
            {result.truncated && " · showing the first 500, narrow the dates to see the rest"}
          </p>
          <AdminSessionList rows={result.rows} showEmployee />
        </>
      )}
    </>
  );
}
