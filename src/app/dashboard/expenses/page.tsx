import { requireEmployeePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { istDateKey } from "@/lib/time";
import { ExpenseSection } from "@/modules/expenses/components/ExpenseSection";
import { listMyExpenses } from "@/modules/expenses/server/service";

export default async function ExpensesPage() {
  const user = await requireEmployeePage();
  const items = await listMyExpenses(user.uid);
  return (
    <>
      <PageHeader title="Expenses" description="Spent your own money for work, like petrol for a customer visit? Claim it here. Once approved, it is paid with your salary." />
      <ExpenseSection today={istDateKey(new Date())} items={items} />
    </>
  );
}
