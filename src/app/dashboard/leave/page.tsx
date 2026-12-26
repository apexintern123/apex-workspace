import { requireEmployeePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { istDateKey } from "@/lib/time";
import { LeaveSection } from "@/modules/leave/components/LeaveSection";
import { listMyLeaves } from "@/modules/leave/server/service";

export default async function LeavePage() {
  const user = await requireEmployeePage();
  const items = await listMyLeaves(user.uid);
  return (
    <>
      <PageHeader title="Leave" description="Ask for leave here. An administrator approves it and decides if it is paid. Approved days are not marked absent." />
      <LeaveSection today={istDateKey(new Date())} items={items} />
    </>
  );
}
