import { requireStaffPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { listPendingAdvances, listRecentDecidedAdvances } from "@/modules/advances/server/service";
import { listPendingCorrections } from "@/modules/corrections/server/service";
import { listPendingExpenses, listRecentDecidedExpenses } from "@/modules/expenses/server/service";
import { listPendingLeaves, listRecentDecidedLeaves } from "@/modules/leave/server/service";
import { RequestsManager } from "@/modules/requests/components/RequestsManager";

export default async function RequestsPage() {
  const me = await requireStaffPage(); // HR reviews first; admins decide
  const [corrections, expenses, leaves, advances, recentExpenses, recentLeaves, recentAdvances] = await Promise.all([
    listPendingCorrections({ uid: me.uid, role: me.role }),
    listPendingExpenses(),
    listPendingLeaves(),
    listPendingAdvances(),
    listRecentDecidedExpenses(),
    listRecentDecidedLeaves(),
    listRecentDecidedAdvances(),
  ]);
  return (
    <>
      <PageHeader
        title="Approvals"
        description={me.role === "hr" ? "Review requests first and tell the admin what you think. The admin decides." : "HR reviews each request first. You make the final decision."}
      />
      <RequestsManager
        role={me.role === "hr" ? "hr" : "admin"}
        myUid={me.uid}
        expenses={expenses}
        leaves={leaves}
        advances={advances}
        corrections={corrections}
        recentExpenses={recentExpenses}
        recentLeaves={recentLeaves}
        recentAdvances={recentAdvances}
      />
    </>
  );
}
