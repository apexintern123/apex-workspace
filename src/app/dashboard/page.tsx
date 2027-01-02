import Link from "next/link";
import { requireEmployeePage } from "@/lib/auth/guards";
import { myOffer } from "@/modules/offers/server/mine";
import { getTodayState, listSessions } from "@/modules/attendance/server/service";
import { ClockPanel } from "@/modules/attendance/components/ClockPanel";
import { AttendanceCalendar, type CalDay } from "@/modules/attendance/components/AttendanceCalendar";
import { monthRange, MONTH_RE } from "@/modules/payroll/month";
import { listMissedToFix, listMyCorrections } from "@/modules/corrections/server/service";
import { missedOutcomes } from "@/modules/payroll/missed";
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
  const state = await getTodayState(user.uid); // also closes a forgotten clock-out from an earlier day
  const [recent, cal, missedToFix, myCorrections, offer] = await Promise.all([
    listSessions(user.uid, 7),
    loadReport({ from: range.from, to: range.to, uid: user.uid }),
    listMissedToFix(user.uid),
    listMyCorrections(user.uid),
    myOffer(user.email),
  ]);
  const mine = cal.report?.employees[0];
  const outcomes = missedOutcomes(mine?.days ?? []);
  const pendingFix = new Set(myCorrections.filter((c) => c.status === "pending").map((c) => c.attendanceId));
  const days: CalDay[] = (mine?.days ?? []).map((c) => {
    const fix = missedToFix.find((m) => m.dateKey === c.date);
    return {
    date: c.date,
    status: c.status,
    firstIn: c.firstIn ? c.firstIn.toISOString() : null,
    lastOut: c.lastOut ? c.lastOut.toISOString() : null,
    seconds: c.seconds,
    sessions: c.sessions,
    lateByMinutes: c.lateByMinutes,
    leavePaid: c.leavePaid,
    holiday: c.holiday,
    note: c.note,
    missedOutcome: outcomes.get(c.date),
    fixId: fix?.id,
    fixPending: fix ? pendingFix.has(fix.id) : false,
  };
  });

  return (
    <div className="mx-auto max-w-xl">
      {offer && !offer.signed && (
        <Link href="/dashboard/profile#offer" className="mb-4 block rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="font-semibold">Your offer letter is waiting for your signature.</span> Tap to read and sign it.
        </Link>
      )}
      <ClockPanel
        name={user.name}
        activeSince={state.active?.clockInAt ?? null}
        activeTasks={state.active?.tasks ?? []}
        completedSeconds={state.completedSeconds}
        serverNow={state.serverNow}
      />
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
