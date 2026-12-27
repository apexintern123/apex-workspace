import Link from "next/link";
import { CalendarOff, Receipt } from "lucide-react";
import { requireEmployeePage } from "@/lib/auth/guards";
import { btn } from "@/components/ui/styles";
import { getTodayState, listSessions } from "@/modules/attendance/server/service";
import { ClockPanel } from "@/modules/attendance/components/ClockPanel";
import { AttendanceCalendar, type CalDay } from "@/modules/attendance/components/AttendanceCalendar";
import { monthRange, MONTH_RE } from "@/modules/payroll/month";
import { loadReport } from "@/modules/reports/server/data";
import { istDateKey } from "@/lib/time";
import { SessionList } from "@/modules/attendance/components/SessionList";

export default async function DashboardPage(props: { searchParams: Promise<{ month?: string }> }) {
  const { month: monthParam } = await props.searchParams;
  const user = await requireEmployeePage();
  const todayKey = istDateKey(new Date());
  const thisMonth = todayKey.slice(0, 7);
  const month = monthParam && MONTH_RE.test(monthParam) && monthParam <= thisMonth ? monthParam : thisMonth;
  const range = monthRange(month);
  const [state, recent, cal] = await Promise.all([getTodayState(user.uid), listSessions(user.uid, 7), loadReport({ from: range.from, to: range.to, uid: user.uid })]);
  const mine = cal.report?.employees[0];
  const days: CalDay[] = (mine?.days ?? []).map((c) => ({
    date: c.date,
    status: c.status,
    firstIn: c.firstIn ? c.firstIn.toISOString() : null,
    lastOut: c.lastOut ? c.lastOut.toISOString() : null,
    seconds: c.seconds,
    sessions: c.sessions,
    lateByMinutes: c.lateByMinutes,
    leavePaid: c.leavePaid,
    note: c.note,
  }));

  return (
    <div className="mx-auto max-w-xl">
      <ClockPanel
        name={user.name}
        activeSince={state.active?.clockInAt ?? null}
        completedSeconds={state.completedSeconds}
        serverNow={state.serverNow}
      />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link href="/dashboard/requests?tab=expense" className={btn.ghost}>
          <Receipt className="h-4 w-4" aria-hidden /> Claim expense
        </Link>
        <Link href="/dashboard/requests?tab=leave" className={btn.ghost}>
          <CalendarOff className="h-4 w-4" aria-hidden /> Ask for leave
        </Link>
      </div>
      <AttendanceCalendar
        key={month}
        label={range.label}
        prevHref={`/dashboard?month=${range.prev}`}
        nextHref={month < thisMonth ? `/dashboard?month=${range.next}` : null}
        todayKey={todayKey}
        firstWeekday={new Date(`${range.from}T00:00:00Z`).getUTCDay()}
        days={days}
        indexMissing={cal.indexMissing}
      />
      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy-900">Recent sessions</h2>
      <SessionList rows={recent.rows} indexMissing={recent.indexMissing} />
    </div>
  );
}
