import { requirePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { listPendingExpenses, listRecentDecidedExpenses } from "@/modules/expenses/server/service";
import { listPendingLeaves, listRecentDecidedLeaves } from "@/modules/leave/server/service";
import { RequestsManager } from "@/modules/requests/components/RequestsManager";

export default async function RequestsPage() {
  await requirePage("admin"); // administrators only
  const [expenses, leaves, recentExpenses, recentLeaves] = await Promise.all([
    listPendingExpenses(),
    listPendingLeaves(),
    listRecentDecidedExpenses(),
    listRecentDecidedLeaves(),
  ]);
  return (
    <>
      <PageHeader title="Requests" description="Expense claims and leave requests from employees and HR." />
      <RequestsManager expenses={expenses} leaves={leaves} recentExpenses={recentExpenses} recentLeaves={recentLeaves} />
    </>
  );
}
