import Link from "next/link";
import { CalendarOff, Receipt } from "lucide-react";
import { requireEmployeePage } from "@/lib/auth/guards";
import { btn } from "@/components/ui/styles";
import { getTodayState, listSessions } from "@/modules/attendance/server/service";
import { ClockPanel } from "@/modules/attendance/components/ClockPanel";
import { SessionList } from "@/modules/attendance/components/SessionList";

export default async function DashboardPage() {
  const user = await requireEmployeePage();
  const [state, recent] = await Promise.all([getTodayState(user.uid), listSessions(user.uid, 7)]);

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
      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy-900">Recent sessions</h2>
      <SessionList rows={recent.rows} indexMissing={recent.indexMissing} />
    </div>
  );
}
