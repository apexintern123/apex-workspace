import { requireEmployeePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { istDateKey } from "@/lib/time";
import { RequestsTabs } from "@/modules/expenses/components/RequestsTabs";
import { advanceEligibility, listMyAdvances } from "@/modules/advances/server/service";
import { listMyExpenses } from "@/modules/expenses/server/service";
import { listMyLeaves } from "@/modules/leave/server/service";

export default async function RequestsPage(props: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await props.searchParams;
  const user = await requireEmployeePage();
  const [expenses, leaves, advances, eligibility] = await Promise.all([listMyExpenses(user.uid), listMyLeaves(user.uid), listMyAdvances(user.uid), advanceEligibility(user.uid)]);
  return (
    <>
      <PageHeader title="Requests" description="Claim an expense, ask for leave, or ask for a salary advance. HR reviews first, then an admin decides." />
      <RequestsTabs initial={tab === "leave" || tab === "advance" ? tab : "expense"}
        today={istDateKey(new Date())}
        expenses={expenses}
        leaves={leaves}
        advances={advances}
        eligibility={{ ok: eligibility.ok, reason: eligibility.reason, max: eligibility.max }}
      />
    </>
  );
}
