import Link from "next/link";
import { requireStaffPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { btn, card } from "@/components/ui/styles";
import { formatDateKey } from "@/lib/time";
import { DeleteOfferButton } from "@/modules/offers/components/DeleteOfferButton";
import { OFFER_STATUS_LABEL } from "@/modules/offers/types";
import { listOffers } from "@/modules/offers/server/service";

export default async function OffersPage() {
  const me = await requireStaffPage(); // admins and HR
  const offers = await listOffers();
  return (
    <>
      <PageHeader title="Offer letters" description="Draft a letter, have an administrator sign and issue it, then download the PDF to send." />
      <Link href="/admin/offers/new" className={`${btn.primary} mb-4 w-full sm:w-auto`}>
        New offer letter
      </Link>
      {offers.length === 0 ? (
        <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No offer letters yet.</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-200`}>
          {offers.map((o) => (
            <li key={o.id} className="flex items-center pr-2">
              <Link href={`/admin/offers/${o.id}`} className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3 hover:bg-brand-50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-navy-900">{o.candidateName}</p>
                  <p className="truncate text-xs text-slate-500">
                    {o.employmentType === "internship" ? "Internship" : "Full-time"} · {o.designation ? `${o.designation}, ` : ""}{o.department} · starts {formatDateKey(o.joiningDate)} · {o.refNo} v{o.version}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-medium text-slate-600">{OFFER_STATUS_LABEL[o.status]}</span>
              </Link>
              {(o.status === "draft" || me.role === "admin") && <DeleteOfferButton id={o.id} name={o.candidateName} issued={o.status !== "draft"} />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
