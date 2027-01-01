import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { card } from "@/components/ui/styles";
import { formatIst } from "@/lib/time";
import { DETAIL_FIELDS, fieldApplies } from "@/modules/onboarding/content";
import { documentsFor } from "@/modules/onboarding/server/service";
import { DocumentCard } from "@/modules/onboarding/components/DocumentCard";
import { ReviewActions } from "@/modules/onboarding/components/ReviewActions";
import { getReview } from "@/modules/onboarding/server/service";

export const dynamic = "force-dynamic";

const when = (iso: string | null) => (iso ? formatIst(new Date(iso)) : "Not yet");

export default async function OnboardingReviewPage(props: { params: Promise<{ uid: string }> }) {
  const me = await requireStaffPage(); // admins and HR
  const { uid } = await props.params;
  const r = await getReview(uid);
  if (!r) notFound();
  const link = "font-medium text-brand-700 underline";
  const statusText = { in_progress: "Still filling in the form", submitted: "Ready for review", changes_requested: "Sent back, waiting for them to fix" }[r.status as "in_progress" | "submitted" | "changes_requested"] ?? "Approved";

  return (
    <>
      <PageHeader title={r.name} description={`${r.email} · ${statusText}`} />
      <div className="space-y-4">
        <section className={`${card} p-4`}>
          <h2 className="mb-3 text-sm font-semibold text-navy-900">Personal details</h2>
          {r.details ? (
            <dl className="divide-y divide-slate-100 text-sm">
              {DETAIL_FIELDS.filter((f) => fieldApplies(f, r.details)).map((f) => (
                <div key={f.key} className={`flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between ${f.key === "noBankReason" ? "rounded-lg bg-amber-50 px-3" : ""}`}>
                  <dt className="text-slate-500">{f.label}</dt>
                  <dd className="font-medium text-navy-900 sm:text-right">{f.options?.find((o) => o.value === r.details?.[f.key])?.label ?? (r.details?.[f.key] || "-")}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-slate-500">Not filled in yet.</p>
          )}
        </section>

        <section className={`${card} p-4`}>
          <h2 className="mb-1 text-sm font-semibold text-navy-900">Documents</h2>
          <p className="mb-2 text-xs text-slate-500">Tap Compare to see each document next to what the person typed.</p>
          <ul className="divide-y divide-slate-100 text-sm">
            {documentsFor(r.details).map((d) => {
              const up = r.uploaded.find((u) => u.key === d.key);
              if (up) {
                const typed = d.compare.flatMap((k) => {
                  const f = DETAIL_FIELDS.find((x) => x.key === k);
                  return f ? [{ label: f.label, value: r.details?.[k] ?? "" }] : [];
                });
                return <DocumentCard key={d.key} uid={uid} docKey={d.key} label={d.label} mime={up.mime} typed={typed} />;
              }
              const reason = r.missingDocs[d.key];
              if (reason) {
                return (
                  <li key={d.key} className="py-3">
                    <p className="flex items-center justify-between gap-3">
                      <span className="text-slate-700">{d.label}</span>
                      <span className="text-amber-800">Not provided</span>
                    </p>
                    <p className="mt-1 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
                      <span className="font-medium">Their reason:</span> {reason}
                    </p>
                  </li>
                );
              }
              return (
                <li key={d.key} className="flex items-center justify-between gap-3 py-3">
                  <span className="text-slate-700">{d.label}</span>
                  <span className={d.required ? "text-red-700" : "text-slate-400"}>{d.required ? "Missing" : "Not provided"}</span>
                </li>
              );
            })}
          </ul>
          {r.details?.experience === "fresher" && <p className="mt-2 text-xs text-slate-500">Fresher: previous-job documents are not applicable.</p>}
        </section>

        <section className={`${card} p-4 text-sm`}>
          <h2 className="mb-3 text-sm font-semibold text-navy-900">Offer letter, terms and quiz</h2>
          <ul className="space-y-2 text-slate-700">
            <li>
              Offer letter:{" "}
              {r.offerId ? (
                <>
                  <a href={`/api/admin/offers/${r.offerId}/pdf`} target="_blank" rel="noreferrer" className={link}>
                    {r.offer?.refNo} (open PDF)
                  </a>{" "}
                  {r.offer?.signed ? <span className="text-emerald-700">· signed {when(r.offerSignedAt)}</span> : <span className="text-red-700">· not signed yet</span>}
                </>
              ) : (
                <span className="text-slate-500">none found for {r.email}</span>
              )}
            </li>
            <li>
              Terms and conditions: {r.termsAcceptedAt ? `accepted ${when(r.termsAcceptedAt)} (version ${r.termsVersion})` : "not accepted yet"}
            </li>
            <li>
              Quiz: {r.quizPassedAt ? `all correct, ${when(r.quizPassedAt)}` : "not passed yet"}
              {r.failedAttempts > 0 && ` · ${r.failedAttempts} wrong ${r.failedAttempts === 1 ? "attempt" : "attempts"} before`}
            </li>
          </ul>
        </section>

        {r.changesNote && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Sent back: {r.changesNote}</p>}

        {r.status === "submitted" ? (
          <ReviewActions uid={uid} canManage={me.role === "admin"} defaultDepartment={r.offerDepartment} defaultDesignation={r.offerDesignation} />
        ) : (
          <p className="text-sm text-slate-500">{r.status === "in_progress" ? "You can decide once they have sent everything." : r.status === "changes_requested" ? "Waiting for them to fix and send again." : "Already approved."}</p>
        )}
      </div>
    </>
  );
}
