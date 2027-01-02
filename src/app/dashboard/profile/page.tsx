import { requireEmployeePage } from "@/lib/auth/guards";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { formatDateKey } from "@/lib/time";
import { formatInr } from "@/modules/payroll/month";
import { PAY_MODE_LABEL } from "@/modules/payroll/runs";
import { listMySlips } from "@/modules/payroll/server/runs";
import { myOffer } from "@/modules/offers/server/mine";
import { MyOfferCard } from "@/modules/offers/components/MyOfferCard";

export default async function ProfilePage() {
  const user = await requireEmployeePage();
  const [slips, offer] = await Promise.all([listMySlips(user.uid), myOffer(user.email)]);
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

      {offer && (
        <div className="mt-6">
          <MyOfferCard refNo={offer.refNo} signed={offer.signed} signedAt={offer.signedAt} />
        </div>
      )}

      <h2 className="mb-3 mt-8 text-sm font-semibold text-navy-900">Salary slips</h2>
      {slips.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">Your slips appear here after each month&rsquo;s payroll is closed.</p>
      ) : (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {slips.map((s) => (
            <li key={s.month} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-navy-900">{s.label}</p>
                <p className="text-xs text-slate-500">
                  {formatInr(s.net)} · {s.paid ? `Paid on ${formatDateKey(s.paid.date)}, ${PAY_MODE_LABEL[s.paid.mode]}` : "Not paid yet"}
                </p>
              </div>
              <a href={`/api/payroll/slip/${s.month}/${user.uid}`} className="flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
                <Download className="h-4 w-4" aria-hidden /> PDF
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
