import { requireEmployeePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";

export default async function ProfilePage() {
  const user = await requireEmployeePage();
  const rows: [string, string][] = [
    ["Name", user.name],
    ["Email", user.email],
    ["Employee ID", user.profile.employeeId],
    ["Joined", user.profile.joiningDate],
  ];
  return (
    <>
      <PageHeader title="Profile" />
      <dl className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:justify-between">
            <dt className="text-sm text-slate-500">{label}</dt>
            <dd className="text-sm font-medium text-navy-900">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
