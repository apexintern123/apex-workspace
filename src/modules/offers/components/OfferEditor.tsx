"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { SignaturePad } from "@/components/ui/SignaturePad";
import { OFFER_STATUS_LABEL, type OfferLetter } from "../types";

const field = "text-sm text-slate-600";

export type Person = { name: string; note: string };

export function OfferEditor({ offer, isAdmin, people }: { offer: OfferLetter | null; isAdmin: boolean; people: Person[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string[]>(offer?.reportingTo ?? []);
  // Anyone already on the letter stays selectable even if they are no longer in the list.
  const options = [...people, ...reporting.filter((n) => !people.some((p) => p.name === n)).map((n) => ({ name: n, note: "" }))];
  const locked = offer !== null && offer.status !== "draft";

  async function call(method: string, url: string, body?: unknown, key = "save") {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        return null;
      }
      return data as { id?: string };
    } catch {
      setError("Network problem. Check your connection and try again.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "");
    const body = {
      candidateName: text("candidateName"), email: text("email"), designation: text("designation"), department: text("department"),
      workLocation: text("workLocation"), reportingTo: reporting, monthlySalary: Number(text("monthlySalary")),
      joiningDate: text("joiningDate"), workingHours: text("workingHours"), probationMonths: Number(text("probationMonths")), noticeDays: Number(text("noticeDays")),
    };
    const out = offer ? await call("PATCH", `/api/admin/offers/${offer.id}`, body) : await call("POST", "/api/admin/offers", body);
    if (!out) return;
    if (offer) router.refresh();
    else router.replace(`/admin/offers/${out.id}`);
  }

  const v = (k: keyof OfferLetter, fallback = "") => String(offer?.[k] ?? fallback);

  return (
    <div className="space-y-6">
      {offer && (
        <p className={`${card} flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm`}>
          <span className="font-medium text-navy-900">
            {offer.refNo} · version {offer.version}
          </span>
          <span className="text-slate-500">{OFFER_STATUS_LABEL[offer.status]}</span>
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <form onSubmit={save} className={`${card} grid gap-4 p-4 sm:grid-cols-2`}>
        <fieldset disabled={locked} className="contents">
          <label className={field}>Full name<input name="candidateName" required defaultValue={v("candidateName")} className={`${input} mt-1`} /></label>
          <label className={field}>
            Google email they will sign in with
            <input name="email" type="email" required autoCapitalize="none" defaultValue={v("email")} className={`${input} mt-1`} />
            <span className="mt-1 block text-xs text-slate-500">Ask them which Gmail they will use. They can only see this letter with that account.</span>
          </label>
          <label className={field}>Designation<input name="designation" required defaultValue={v("designation")} className={`${input} mt-1`} /></label>
          <label className={field}>Department (optional)<input name="department" defaultValue={v("department")} className={`${input} mt-1`} /></label>
          <label className={field}>Work location<input name="workLocation" required defaultValue={v("workLocation", "Surat")} className={`${input} mt-1`} /></label>
          <div className={field}>
            Reporting to (optional)
            <details className="group relative mt-1">
              <summary className={`${input} flex cursor-pointer list-none items-center justify-between gap-2 ${locked ? "pointer-events-none opacity-60" : ""}`}>
                <span className={`truncate ${reporting.length ? "text-navy-900" : "text-slate-400"}`}>{reporting.length ? reporting.join(", ") : "Select one or more people"}</span>
                <span aria-hidden className="text-slate-400 group-open:rotate-180">▾</span>
              </summary>
              <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                {options.length === 0 && <li className="px-3 py-3 text-sm text-slate-500">No people yet.</li>}
                {options.map((p) => (
                  <li key={p.name}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 hover:bg-brand-50">
                      <input
                        type="checkbox"
                        checked={reporting.includes(p.name)}
                        onChange={(e) => setReporting((r) => (e.target.checked ? [...r, p.name] : r.filter((n) => n !== p.name)))}
                        className="h-5 w-5"
                      />
                      <span className="min-w-0 flex-1 truncate text-sm text-navy-900">{p.name}</span>
                      {p.note && <span className="shrink-0 text-xs text-slate-400">{p.note}</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </details>
          </div>
          <label className={field}>Monthly salary (Rs.)<input name="monthlySalary" type="number" inputMode="numeric" min={1} required defaultValue={v("monthlySalary")} className={`${input} mt-1`} /></label>
          <label className={field}>Date of joining<input name="joiningDate" type="date" required defaultValue={v("joiningDate")} className={`${input} mt-1`} /></label>
          <label className={`${field} sm:col-span-2`}>Working hours<input name="workingHours" required defaultValue={v("workingHours", "9:30 AM to 6:30 PM, Monday to Saturday")} className={`${input} mt-1`} /></label>
          <label className={field}>Probation (months)<input name="probationMonths" type="number" inputMode="numeric" min={0} max={12} required defaultValue={v("probationMonths", "3")} className={`${input} mt-1`} /></label>
          <label className={field}>Notice period (days)<input name="noticeDays" type="number" inputMode="numeric" min={0} max={180} required defaultValue={v("noticeDays", "30")} className={`${input} mt-1`} /></label>
        </fieldset>
        {!locked && (
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" disabled={busy === "save"} className={btn.primary}>
              {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              Save draft
            </button>
            {offer && (
              <a href={`/api/admin/offers/${offer.id}/pdf`} target="_blank" rel="noreferrer" className={btn.ghost}>
                Preview PDF
              </a>
            )}
            {offer && (
              <button
                type="button"
                disabled={busy === "delete"}
                onClick={async () => {
                  if (!confirm("Delete this draft?")) return;
                  if (await call("DELETE", `/api/admin/offers/${offer.id}`, undefined, "delete")) router.replace("/admin/offers");
                }}
                className={btn.plain}
              >
                Delete draft
              </button>
            )}
          </div>
        )}
      </form>

      {offer?.status === "draft" && (
        <section className={`${card} p-4`}>
          <h2 className="text-sm font-semibold text-navy-900">Sign and issue</h2>
          {isAdmin ? (
            <>
              <p className="mb-3 mt-1 text-sm text-slate-600">Save any changes first, then sign. After issuing, the details are locked. To change something later, create a new version.</p>
              <SignaturePad onChange={setSignature} label="Sign here with your finger or mouse" />
              <button
                type="button"
                disabled={!signature || busy === "issue"}
                onClick={async () => {
                  if (!confirm("Issue this letter? Details will be locked.")) return;
                  if (await call("POST", `/api/admin/offers/${offer.id}/issue`, { signature }, "issue")) router.refresh();
                }}
                className={`${btn.primary} mt-3 w-full sm:w-auto`}
              >
                {busy === "issue" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                Sign and issue
              </button>
            </>
          ) : (
            <p className="mt-1 text-sm text-slate-600">An administrator signs and issues the letter. Save the draft and tell them it is ready.</p>
          )}
        </section>
      )}

      {offer && locked && (
        <section className={`${card} flex flex-wrap gap-2 p-4`}>
          <a href={`/api/admin/offers/${offer.id}/pdf`} className={btn.primary}>
            <Download className="h-4 w-4" aria-hidden /> Download PDF
          </a>
          {isAdmin && (
            <button
              type="button"
              disabled={busy === "delete"}
              onClick={async () => {
                if (!confirm("Delete this offer letter permanently? This cannot be undone.")) return;
                if (await call("DELETE", `/api/admin/offers/${offer.id}`, undefined, "delete")) router.replace("/admin/offers");
              }}
              className={btn.plain}
            >
              Delete letter
            </button>
          )}
          {offer.status !== "superseded" && (
            <button
              type="button"
              disabled={busy === "revise"}
              onClick={async () => {
                const out = await call("POST", `/api/admin/offers/${offer.id}/revise`, undefined, "revise");
                if (out?.id) router.push(`/admin/offers/${out.id}`);
              }}
              className={btn.ghost}
            >
              Create new version
            </button>
          )}
        </section>
      )}
    </div>
  );
}
