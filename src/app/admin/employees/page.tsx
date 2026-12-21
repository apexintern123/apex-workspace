import { requireStaffPage } from "@/lib/auth/guards";
import { listEmployees, listPending } from "@/modules/employees/server/service";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmployeesManager } from "@/modules/employees/components/EmployeesManager";

export default async function EmployeesPage() {
  const me = await requireStaffPage();
  const canManage = me.role === "admin";
  // HR sees employees (not administrators) and cannot approve, disable or edit anyone.
  const [pending, all] = await Promise.all([canManage ? listPending() : Promise.resolve([]), listEmployees()]);
  const employees = canManage ? all : all.filter((e) => e.role !== "admin");
  return (
    <>
      <PageHeader
        title="Employees"
        description={canManage ? "Approve new sign-ins, and enable or disable access for existing employees." : "Your team. Open a person to see their attendance."}
      />
      <EmployeesManager pending={pending} employees={employees} currentUid={me.uid} canManage={canManage} />
    </>
  );
}
