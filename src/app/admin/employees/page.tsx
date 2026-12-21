import { requireStaffPage } from "@/lib/auth/guards";
import { listEmployees, listPending } from "@/modules/employees/server/service";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmployeesManager } from "@/modules/employees/components/EmployeesManager";

export default async function EmployeesPage() {
  const me = await requireStaffPage();
  const canManage = me.role === "admin";
  // HR approves new sign-ins as Employee and sees employees (not administrators). Only admins disable, edit or change roles.
  const [pending, all] = await Promise.all([listPending(), listEmployees()]);
  const employees = canManage ? all : all.filter((e) => e.role !== "admin");
  return (
    <>
      <PageHeader
        title="Employees"
        description={canManage ? "Approve new sign-ins, and enable or disable access for existing employees." : "Approve new sign-ins as Employee, and open a person to see their attendance."}
      />
      <EmployeesManager pending={pending} employees={employees} currentUid={me.uid} canManage={canManage} />
    </>
  );
}
