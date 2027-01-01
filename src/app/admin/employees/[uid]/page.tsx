import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, FolderOpen } from "lucide-react";
import { requireStaffPage } from "@/lib/auth/guards";
import { ROLE_LABEL } from "@/types";
import { getBankDetails, getEmployee } from "@/modules/employees/server/service";
import { BankForm } from "@/modules/employees/components/BankForm";
import { listSessionsForAdmin } from "@/modules/attendance/server/admin";
import { AdminSessionList } from "@/modules/attendance/components/AdminSessionList";
import { AddSessionForm } from "@/modules/attendance/components/AddSessionForm";
import { EmployeeEditForm } from "@/modules/employees/components/EmployeeEditForm";
import { RoleForm } from "@/modules/employees/components/RoleForm";
import { FlexibleForm } from "@/modules/employees/components/FlexibleForm";
import { DriveBackupButton } from "@/modules/employees/components/DriveBackupButton";
import { SalaryForm } from "@/modules/employees/components/SalaryForm";
import { card } from "@/components/ui/styles";
import { adminDb } from "@/lib/firebase/admin";

export default async function EmployeePage(props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  const me = await requireStaffPage();
  const employee = await getEmployee(params.uid);
  // HR works with employees. Administrator accounts are not part of her view.
  if (!employee || (me.role !== "admin" && employee.role === "admin")) notFound();
  // Admins edit anyone (admins excepted for pay). HR edits others but not themselves.
  const canEditDetails = me.role === "admin" || me.uid !== employee.uid;
  const canEditPay = employee.role !== "admin" && (me.role === "admin" || me.uid !== employee.uid);
  const history = await listSessionsForAdmin(params.uid, 60);
  const active = employee.employmentStatus === "active";
  // People who joined through onboarding have their details and documents on file.
  const joiningSnap = await adminDb().collection("onboarding").doc(params.uid).get();
  const hasJoiningFile = joiningSnap.exists;
  const noBank = joiningSnap.data()?.details?.hasBank === "no";
  const bank = me.role === "admin" && employee.role !== "admin" ? await getBankDetails(params.uid) : null;

  const rows: [string, string][] = [
    ["Employee ID", employee.employeeId],
    ["Email", employee.email],
    ["Role", ROLE_LABEL[employee.role]],
    ["Department", employee.department || "Not set"],
    ["Designation", employee.designation || "Not set"],
    ["Joined", employee.joiningDate],
    ...(noBank ? ([["Bank account", "None yet. Pay by cash or UPI"]] as [string, string][]) : []),
  ];

  return (
    <>
      <Link href="/admin/employees" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-slate-600">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Employees
      </Link>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-semibold text-navy-900 sm:text-2xl">{employee.name}</h1>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
          {active ? "Active" : "Disabled"}
        </span>
      </div>

      <dl className={`${card} mb-6 divide-y divide-slate-200`}>
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 px-4 py-3">
            <dt className="text-sm text-slate-500">{label}</dt>
            <dd className="truncate text-sm font-medium text-navy-900">{value}</dd>
          </div>
        ))}
      </dl>

      {hasJoiningFile ? (
        <Link href={`/admin/onboarding/${employee.uid}`} className={`${card} mb-6 flex min-h-14 items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-brand-700 hover:bg-brand-50`}>
          <span className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4" aria-hidden /> Documents and joining details
          </span>
          <span aria-hidden>Open</span>
        </Link>
      ) : (
        <p className={`${card} mb-6 px-4 py-3 text-sm text-slate-500`}>No joining documents on file. This person joined before onboarding was added.</p>
      )}

      {hasJoiningFile && me.role === "admin" && <DriveBackupButton uid={employee.uid} label="Back up documents to Google Drive" />}
      {me.role === "admin" && <RoleForm uid={employee.uid} role={employee.role} isSelf={me.uid === employee.uid} />}
      {canEditPay && <FlexibleForm uid={employee.uid} flexible={employee.flexibleHours} />}
      {bank && <BankForm uid={employee.uid} bank={bank} />}
      {canEditPay && <SalaryForm uid={employee.uid} monthlySalary={employee.monthlySalary} />}

      {canEditDetails && (
        <details className="mb-8">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-navy-900">Edit details</summary>
          <div className="mt-2">
            <EmployeeEditForm employee={employee} />
          </div>
        </details>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Attendance history</h2>
      {employee.role !== "admin" && (
        <div className="mb-3">
          <AddSessionForm uid={employee.uid} />
        </div>
      )}
      {history.indexMissing ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          History needs a one-time database index. Deploy it (see the README), then reload.
        </p>
      ) : (
        <AdminSessionList rows={history.rows} showEmployee={false} />
      )}
    </>
  );
}
