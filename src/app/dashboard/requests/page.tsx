import { requireEmployeePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { istDateKey } from "@/lib/time";
import { RequestsTabs } from "@/modules/expenses/components/RequestsTabs";
import { listMyExpenses } from "@/modules/expenses/server/service";
import { listMyLeaves } from "@/modules/leave/server/service";

export default async function RequestsPage(props: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await props.searchParams;
  const user = await requireEmployeePage();
  const [expenses, leaves] = await Promise.all([listMyExpenses(user.uid), listMyLeaves(user.uid)]);
  return (
    <>
      <PageHeader title="Requests" description="Claim money you spent for work, or ask for time off. An administrator approves them." />
      <RequestsTabs initial={tab === "leave" ? "leave" : "expense"} today={istDateKey(new Date())} expenses={expenses} leaves={leaves} />
    </>
  );
}
