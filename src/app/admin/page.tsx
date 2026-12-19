import Link from "next/link";
import { requirePage } from "@/lib/auth/guards";
import { countOverview } from "@/modules/employees/server/service";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function AdminPage() {
  await requirePage("admin");
  const { totalEmployees, activeEmployees, pendingRequests } = await countOverview();

  const stats = [
    { label: "Employees", value: totalEmployees },
    { label: "Active", value: activeEmployees },
    { label: "Pending requests", value: pendingRequests },
  ];

  return (
    <>
      <PageHeader title="Overview" />
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className="mt-1 text-2xl font-semibold text-navy-900">{s.value}</p>
          </div>
        ))}
      </div>
      {pendingRequests > 0 && (
        <p className="mt-6 text-sm text-slate-600">
          {pendingRequests} {pendingRequests === 1 ? "person is" : "people are"} waiting for approval.{" "}
          <Link href="/admin/employees" className="font-medium text-navy-900 underline">
            Review requests
          </Link>
        </p>
      )}
      <p className="mt-6 text-sm text-slate-500">Live attendance and hours worked arrive in Phase 3 and 4.</p>
    </>
  );
}
