"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Mail } from "lucide-react";
import { formatIst } from "@/lib/time";
import { btn, card, input } from "@/components/ui/styles";
import { useDialog } from "@/components/ui/useDialog";
import { COMMON_DESIGNATIONS, DEPARTMENTS, DESIGNATIONS, type Department } from "../departments";
import { OFFER_STATUS_LABEL, type OfferLetter } from "../types";

const field = "text-sm text-slate-600";
const LOCATIONS = ["Surat office", "Mumbai office", "Work from home"];

export function OfferEditor({ offer, isAdmin, signoffReady = true }: { offer: OfferLetter | null; isAdmin: boolean; signoffReady?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { ask, dialog } = useDialog();
  const [emailMsg, setEmailMsg] = useState<string | null>(null);
  const [emailFailed, setEmailFailed] = useState(false);
  const [type, setType] = useState<"fulltime" | "internship">(offer?.employmentType ?? "fulltime");
  const [dept, setDept] = useState(offer?.department ?? "");
  const FLEX = "Flexible timings";
  const [flexible, setFlexible] = useState(offer ? offer.workingHours === FLEX : false);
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
      workLocation: text("workLocation"), reportingTo: text("reportingTo"), employmentType: type, monthlySalary: Number(text("monthlySalary")),
      joiningDate: text("joiningDate"), workingHours: flexible ? FLEX : text("workingHours"),
      internshipMonths: Number(text("internshipMonths") || 0), probationMonths: Number(text("probationMonths") || 0), noticeDays: Number(text("noticeDays") || 0),
    };
    const out = offer ? await call("PATCH", `/api/admin/offers/${offer.id}`, body) : await call("POST", "/api/admin/offers", body);
    if (!out) return;
    if (offer) router.refresh();
    else router.replace(`/admin/offers/${out.id}`);
  }

  const v = (k: keyof OfferLetter, fallback = "") => String(offer?.[k] ?? fallback);

  return (
    <div className="space-y-6">
      {dialog}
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
          <label className={`${field} sm:col-span-2`}>
            Type of offer
            <select value={type} onChange={(e) => setType(e.target.value as "fulltime" | "internship")} className={`${input} mt-1`}>
              <option value="fulltime">Full-time job</option>
              <option value="internship">Internship</option>
            </select>
          </label>
          <label className={field}>Full name<input name="candidateName" required defaultValue={v("candidateName")} className={`${input} mt-1`} /></label>
          <label className={field}>
            Google email they will sign in with
            <input name="email" type="email" required autoCapitalize="none" defaultValue={v("email")} className={`${input} mt-1`} />
            <span className="mt-1 block text-xs text-slate-500">Ask them which Gmail they will use. They can only see this letter with that account.</span>
          </label>
          <label className={field}>
            Department
            <select name="department" required value={dept} onChange={(e) => setDept(e.target.value)} className={`${input} mt-1`}>
              <option value="" disabled>
                Choose a department
              </option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className={field}>
            {type === "internship" ? "Role, e.g. Marketing Intern (optional)" : "Designation (optional)"}
            <input name="designation" list="designation-options" autoComplete="off" defaultValue={v("designation")} className={`${input} mt-1`} />
            <datalist id="designation-options">
              {[...(DESIGNATIONS[dept as Department] ?? []), ...COMMON_DESIGNATIONS].map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
            <span className="mt-1 block text-xs text-slate-500">Pick a suggestion or type your own. You can also leave it empty.</span>
          </label>
          <label className={field}>
            Work location
            <select name="workLocation" required defaultValue={v("workLocation", LOCATIONS[0])} className={`${input} mt-1`}>
              {[...LOCATIONS, ...(offer && !LOCATIONS.includes(offer.workLocation) ? [offer.workLocation] : [])].map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className={field}>Reporting to (optional)<input name="reportingTo" defaultValue={v("reportingTo")} placeholder="Type the name or names" className={`${input} mt-1`} /></label>
          <label className={field}>
            {type === "internship" ? "Monthly stipend (Rs., enter 0 if unpaid)" : "Monthly salary (Rs.)"}
            <input name="monthlySalary" type="number" inputMode="numeric" min={type === "internship" ? 0 : 1} required defaultValue={v("monthlySalary")} className={`${input} mt-1`} />
          </label>
          <label className={field}>{type === "internship" ? "Start date" : "Date of joining"}<input name="joiningDate" type="date" required defaultValue={v("joiningDate")} className={`${input} mt-1`} /></label>
          <label className={field}>
            Working hours
            <select value={flexible ? "flexible" : "fixed"} onChange={(e) => setFlexible(e.target.value === "flexible")} className={`${input} mt-1`}>
              <option value="fixed">Fixed timings (type them)</option>
              <option value="flexible">Flexible timings</option>
            </select>
          </label>
          {flexible ? (
            <div className={`${field} flex items-end pb-3 text-slate-500`}>The letter will say &ldquo;Flexible timings&rdquo;.</div>
          ) : (
            <label className={field}>
              Timings
              <input name="workingHours" required defaultValue={offer && offer.workingHours !== FLEX ? offer.workingHours : "Mon to Fri 10:00 AM to 6:30 PM, Saturday 10:00 AM to 2:00 PM"} className={`${input} mt-1`} />
            </label>
          )}
          {type === "internship" ? (
            <label className={field}>
              Internship duration (months)
              <input name="internshipMonths" type="number" inputMode="numeric" min={1} max={24} required defaultValue={v("internshipMonths", "3")} className={`${input} mt-1`} />
            </label>
          ) : (
            <>
              <label className={field}>Probation (months)<input name="probationMonths" type="number" inputMode="numeric" min={0} max={12} required defaultValue={v("probationMonths", "3")} className={`${input} mt-1`} /></label>
              <label className={field}>Notice period (days)<input name="noticeDays" type="number" inputMode="numeric" min={0} max={180} required defaultValue={v("noticeDays", "30")} className={`${input} mt-1`} /></label>
            </>
          )}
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
                  if (!(await ask({ title: "Delete this draft?", confirmLabel: "Delete", danger: true }))) return;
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
          <h2 className="text-sm font-semibold text-navy-900">Issue the letter</h2>
          {isAdmin ? (
            <>
              {!signoffReady && (
                <p className="mb-3 mt-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  The director&rsquo;s signature and stamp have not been uploaded yet, so this letter would be issued without them. Run scripts/upload-signoff.mjs first.
                </p>
              )}
              <p className="mb-3 mt-1 text-sm text-slate-600">Save any changes first. When you issue it, the director&rsquo;s signature, stamp and company seal are added automatically and the details are locked. To change something later, create a new version.</p>
              <button
                type="button"
                disabled={busy === "issue"}
                onClick={async () => {
                  if (!(await ask({ title: "Issue this letter?", message: "The details will be locked and the director's signature, stamp and seal are added.", confirmLabel: "Issue letter" }))) return;
                  if (await call("POST", `/api/admin/offers/${offer.id}/issue`, {}, "issue")) router.refresh();
                }}
                className={`${btn.primary} mt-3 w-full sm:w-auto`}
              >
                {busy === "issue" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                Issue letter
              </button>
            </>
          ) : (
            <p className="mt-1 text-sm text-slate-600">An administrator issues the letter. Save the draft and tell them it is ready.</p>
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
                if (!(await ask({ title: "Delete this offer letter?", message: "This is permanent and cannot be undone.", confirmLabel: "Delete", danger: true }))) return;
                if (await call("DELETE", `/api/admin/offers/${offer.id}`, undefined, "delete")) router.replace("/admin/offers");
              }}
              className={btn.plain}
            >
              Delete letter
            </button>
          )}
          {(offer.status === "issued" || offer.status === "signed") && (
            <div className="w-full">
              <button
                type="button"
                disabled={busy === "email"}
                onClick={async () => {
                  setEmailMsg(null);
                  setEmailFailed(false);
                  if (!(await ask({ title: offer.emailedAt ? "Email this letter again?" : "Email this letter?", message: `It goes to ${offer.email} from karanrathod19@apexsmarthome.in, with Pratiksha in CC. The PDF is attached.`, confirmLabel: "Send email" }))) return;
                  if (await call("POST", `/api/admin/offers/${offer.id}/email`, {}, "email")) {
                    setEmailMsg(`Email sent to ${offer.email}, with Pratiksha in CC.`);
                    router.refresh();
                  } else setEmailFailed(true);
                }}
                className={btn.ghost}
              >
                {busy === "email" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mail className="h-4 w-4" aria-hidden />}
                {offer.emailedAt ? "Email again" : "Email to candidate"}
              </button>
              {offer.emailedAt && <p className="mt-1 text-xs text-slate-500">Last emailed {formatIst(new Date(offer.emailedAt))}</p>}
              {emailMsg && <p role="status" className="mt-1 text-sm text-emerald-700">{emailMsg}</p>}
              {emailFailed && error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
            </div>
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
