import { requireEmployeePage } from "@/lib/auth/guards";
import { listSessions } from "@/modules/attendance/server/service";
import { PageHeader } from "@/components/layout/PageHeader";
import { SessionList } from "@/modules/attendance/components/SessionList";

export default async function HistoryPage() {
  const user = await requireEmployeePage();
  const { rows, indexMissing } = await listSessions(user.uid, 60);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="History" description="Your most recent attendance sessions." />
      <SessionList rows={rows} indexMissing={indexMissing} />
    </div>
  );
}
