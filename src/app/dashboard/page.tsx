import { requireEmployeePage } from "@/lib/auth/guards";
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
      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy-900">Recent sessions</h2>
      <SessionList rows={recent.rows} indexMissing={recent.indexMissing} />
    </div>
  );
}
