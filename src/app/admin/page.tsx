import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/guards";
import { getOverview } from "@/modules/attendance/server/admin";
import { getTodayState } from "@/modules/attendance/server/service";
import { countOverview } from "@/modules/employees/server/service";
import { countPendingAdvances } from "@/modules/advances/server/service";
import { countAwaitingHr } from "@/modules/requests/server/review";
import { countPendingExpenses } from "@/modules/expenses/server/service";
import { countPendingLeaves } from "@/modules/leave/server/service";
import { PageHeader } from "@/components/layout/PageHeader";
import { AutoRefresh } from "@/components/layout/AutoRefresh";
import { card } from "@/components/ui/styles";
import { formatDuration, formatIst, formatIstClock } from "@/lib/time";

export default async function AdminPage() {
  const me = await requireStaffPage();
  const [o, counts, expenseCount, leaveCount, advanceCount, toReview, mine] = await Promise.all([
    getOverview(),
    countOverview(),
    me.role === "admin" ? countPendingExpenses() : Promise.resolve(0),
    me.role === "admin" ? countPendingLeaves() : Promise.resolve(0),
    me.role === "admin" ? countPendingAdvances() : Promise.resolve(0),
    me.role === "hr" ? countAwaitingHr(me.uid) : Promise.resolve(0),
    me.role === "hr" ? getTodayState(me.uid) : Promise.resolve(null),
  ]);

  const stats = [
    { label: "Employees & HR", value: String(o.totalEmployees) },
    { label: "Working now", value: String(o.working) },
    { label: "Completed today", value: String(o.completed) },
    { label: "Not clocked in", value: String(o.notClockedIn) },
    { label: "On leave", value: String(o.onLeave) },
  ];

  return (
    <>
      <AutoRefresh seconds={60} />
      <PageHeader title="Overview" description={`Updated ${formatIstClock(new Date(o.serverNow))}. Refreshes every minute.`} />

      {mine && (
        <Link href="/dashboard" className="mb-4 flex min-h-14 items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-700">
          <span>{mine.active ? `You are clocked in since ${formatIst(new Date(mine.active.clockInAt))}` : "You have not clocked in yet today"}</span>
          <span aria-hidden>{mine.active ? "Clock out" : "Clock in"}</span>
        </Link>
      )}

      {counts.pendingRequests > 0 && (
        <Link href="/admin/employees" className="mb-4 flex min-h-11 items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          <span>
            {counts.pendingRequests} {counts.pendingRequests === 1 ? "person is" : "people are"} waiting for approval
          </span>
          <span aria-hidden>Review</span>
        </Link>
      )}

      {toReview > 0 && (
        <Link href="/admin/requests" className="mb-4 flex min-h-11 items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          <span>
            {toReview} {toReview === 1 ? "request is" : "requests are"} waiting for your review
          </span>
          <span aria-hidden>Review</span>
        </Link>
      )}

      {expenseCount + leaveCount + advanceCount > 0 && (
        <Link href="/admin/requests" className="mb-4 flex min-h-11 items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          <span>
            {[expenseCount > 0 && `${expenseCount} expense ${expenseCount === 1 ? "claim" : "claims"}`, leaveCount > 0 && `${leaveCount} leave ${leaveCount === 1 ? "request" : "requests"}`, advanceCount > 0 && `${advanceCount} salary ${advanceCount === 1 ? "advance" : "advances"}`]
              .filter(Boolean)
              .join(", ")}{" "}
            waiting
          </span>
          <span aria-hidden>Review</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {stats.map((s) => (
          <div key={s.label} className={`${card} p-4`}>
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className="mt-1 text-2xl font-semibold text-navy-900">{s.value}</p>
          </div>
        ))}
        <div className={`${card} col-span-2 p-4 lg:col-span-1`}>
          <p className="text-sm text-slate-500">Hours today</p>
          <p className="mt-1 text-2xl font-semibold text-navy-900">{formatDuration(o.secondsToday)}</p>
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy-900">Working now</h2>
      {o.workingNow.length === 0 ? (
        <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>Nobody is clocked in right now.</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-200`}>
          {o.workingNow.map((w) => (
            <li key={w.uid}>
              <Link href={`/admin/employees/${w.uid}`} className="flex min-h-14 items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-navy-900">
                    {w.name} <span className="font-normal text-slate-400">· {w.employeeId}</span>
                  </p>
                  <p className="text-sm text-slate-500">Since {formatIst(new Date(w.since))}</p>
                </div>
                {w.stale && (
                  <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Needs correction</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
