import { requirePage } from "@/lib/auth/guards";
import { listEmployees, listPending } from "@/modules/employees/server/service";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmployeesManager } from "@/modules/employees/components/EmployeesManager";

export default async function EmployeesPage() {
  const me = await requirePage("admin");
  const [pending, employees] = await Promise.all([listPending(), listEmployees()]);
  return (
    <>
      <PageHeader
        title="Employees"
        description="Approve new sign-ins, and enable or disable access for existing employees."
      />
      <EmployeesManager pending={pending} employees={employees} currentUid={me.uid} />
    </>
  );
}
