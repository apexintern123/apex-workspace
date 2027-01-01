"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { SignaturePad } from "@/components/ui/SignaturePad";
import { btn, input } from "@/components/ui/styles";
import { DETAIL_FIELDS, DOCUMENTS, documentApplies, fieldApplies, MAX_FILE_BYTES, MIN_REASON_CHARS, QUIZ, TERMS, TERMS_TITLE } from "../content";
import type { OnboardingView } from "../server/service";

type Api = <T = unknown>(url: string, body?: unknown) => Promise<T | null>;

function useApi(onError: (m: string) => void, setBusy: (b: string | null) => void): Api {
  const router = useRouter();
  return async function call<T>(url: string, body: unknown = {}) {
    setBusy(url);
    onError("");
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onError(data.error ?? "Something went wrong. Try again.");
        return null;
      }
      router.refresh();
      return data as T;
    } catch {
      onError("Network problem. Check your connection and try again.");
      return null;
    } finally {
      setBusy(null);
    }
  };
}

/** Photos are shrunk on the phone to fit; PDFs cannot be, so they must already be small. */
async function prepareFile(file: File): Promise<{ mime: string; data: string; name: string }> {
  const toBase64 = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
      r.onerror = () => reject(new Error("read"));
      r.readAsDataURL(blob);
    });
  if (file.type === "application/pdf") {
    if (file.size > MAX_FILE_BYTES) throw new Error("This PDF is too big (limit 700 KB). Take a photo of the document instead.");
    return { mime: file.type, data: await toBase64(file), name: file.name };
  }
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo (JPG or PNG) or a PDF.");
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("This photo format isn't supported. Take a normal JPG or PNG photo.");
  }
  let scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  for (let attempt = 0; attempt < 6; attempt++) {
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, "image/jpeg", Math.max(0.5, 0.8 - attempt * 0.06)));
    if (blob && blob.size <= MAX_FILE_BYTES * 0.92) return { mime: "image/jpeg", data: await toBase64(blob), name: file.name.replace(/\.\w+$/, "") + ".jpg" };
    scale *= 0.8;
  }
  throw new Error("Could not make this photo small enough. Try a clearer, closer photo.");
}

export function OnboardingWizard({ view, name, email }: { view: OnboardingView; name: string; email: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const call = useApi(setError, setBusy);
  const hasOffer = view.offer !== null;
  const steps = ["Details", ...(hasOffer ? ["Offer letter"] : []), "Documents", "Terms", "Quiz"];
  const at = { details: 0, offer: 1, documents: hasOffer ? 2 : 1, terms: hasOffer ? 3 : 2, quiz: hasOffer ? 4 : 3 } as Record<string, number>;
  const current = at[view.step] ?? -1;

  return (
    <div className="min-h-screen bg-navy-950">
      <main className="mx-auto max-w-xl px-5 py-8">
        <Logo className="mb-6" />
        <p className="text-sm font-medium text-accent-500">{BRAND.productName}</p>
        <h1 className="mt-1 text-2xl font-semibold text-white">{view.step === "waiting" ? "Waiting for approval" : `Welcome, ${name.split(" ")[0]}`}</h1>

        {current >= 0 && (
          <ol className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300" aria-label="Progress">
            {steps.map((s, i) => (
              <li key={s} className={i === current ? "font-semibold text-white" : i < current ? "text-emerald-300" : ""}>
                {i < current ? "✓ " : `${i + 1}. `}
                {s}
              </li>
            ))}
          </ol>
        )}

        <div className="mt-5 rounded-xl bg-white p-5 text-sm text-slate-700">
          {error && (
            <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
              {error}
            </p>
          )}
          {view.step === "details" && <DetailsStep view={view} call={call} busy={busy} />}
          {view.step === "offer" && <OfferStep call={call} busy={busy} />}
          {view.step === "documents" && <DocumentsStep view={view} call={call} busy={busy} setError={setError} />}
          {view.step === "terms" && <TermsStep view={view} call={call} busy={busy} />}
          {view.step === "quiz" && <QuizStep call={call} busy={busy} />}
          {view.step === "waiting" && (
            <div className="flex gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
              <p>Everything is sent. An administrator or HR will look at your details and documents. You will get access once they approve. Sign in again after that.</p>
            </div>
          )}
          {view.step === "fix" && <FixStep view={view} call={call} busy={busy} setError={setError} />}
        </div>

        <p className="mt-4 text-xs text-slate-400">
          Signed in as <span className="text-slate-200">{email}</span>
        </p>
        <div className="mt-2">
          <SignOutButton onDark className="-ml-3" />
        </div>
      </main>
    </div>
  );
}

const label = "block text-slate-600";

function DetailsForm({ view, call, busy, submitLabel }: { view: OnboardingView; call: Api; busy: string | null; submitLabel: string }) {
  // "Same as ..." ticks (Aadhaar address). New forms start ticked; saved ones are ticked if the two matched.
  const [same, setSame] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(DETAIL_FIELDS.filter((d) => d.sameAs).map((d) => [d.key, view.details ? (view.details[d.key] ?? "") === (view.details[d.sameAs!.key] ?? "") : true])),
  );
  // Answers that other fields depend on (bank account yes/no), so those fields show and hide as they change.
  const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries(DETAIL_FIELDS.filter((d) => d.when).map((d) => [d.when!.key, view.details?.[d.when!.key] ?? ""])));
  const watched = new Set(DETAIL_FIELDS.flatMap((d) => (d.when ? [d.when.key] : [])));
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        await call(
          "/api/onboarding/details",
          Object.fromEntries(DETAIL_FIELDS.map((d) => [d.key, String(f.get(d.sameAs && same[d.key] ? d.sameAs.key : d.key) ?? "")])),
        );
      }}
      className="space-y-4"
    >
      {DETAIL_FIELDS.filter((f) => fieldApplies(f, answers)).map((f) => (
        <div key={f.key}>
        {f.sameAs && (
          <label className="mb-1 flex items-start gap-3 text-slate-700">
            <input type="checkbox" checked={same[f.key]} onChange={(e) => setSame({ ...same, [f.key]: e.target.checked })} className="mt-0.5 h-5 w-5" />
            <span>{f.sameAs.label}</span>
          </label>
        )}
        {f.sameAs && same[f.key] ? null : (
        <label className={label}>
          {f.label}
          {f.hint && <span className="text-slate-400"> ({f.hint})</span>}
          {f.type === "select" ? (
            <select name={f.key} required={f.required} defaultValue={view.details?.[f.key] ?? ""} onChange={watched.has(f.key) ? (e) => setAnswers({ ...answers, [f.key]: e.target.value }) : undefined} className={`${input} mt-1`}>
              <option value="" disabled>
                Choose
              </option>
              {f.options?.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : f.type === "textarea" ? (
            <textarea name={f.key} required={f.required} rows={3} defaultValue={view.details?.[f.key] ?? ""} className={`${input} mt-1 py-2`} />
          ) : (
            <input
              name={f.key}
              type={f.type === "tel" ? "text" : f.type}
              inputMode={f.type === "tel" ? "numeric" : undefined}
              required={f.required}
              defaultValue={view.details?.[f.key] ?? ""}
              autoCapitalize={f.upper ? "characters" : undefined}
              className={`${input} mt-1`}
            />
          )}
        </label>
        )}
        </div>
      ))}
      <button type="submit" disabled={busy !== null} className={`${btn.primary} w-full`}>
        {busy === "/api/onboarding/details" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {submitLabel}
      </button>
    </form>
  );
}

function DetailsStep({ view, call, busy }: { view: OnboardingView; call: Api; busy: string | null }) {
  return (
    <>
      <h2 className="mb-1 text-base font-semibold text-navy-900">Your details</h2>
      <p className="mb-4 text-slate-500">Fill these in exactly as they appear on your documents.</p>
      <DetailsForm view={view} call={call} busy={busy} submitLabel="Save and continue" />
    </>
  );
}

function OfferStep({ call, busy }: { call: Api; busy: string | null }) {
  const [sig, setSig] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  return (
    <>
      <h2 className="mb-1 text-base font-semibold text-navy-900">Your offer letter</h2>
      <p className="mb-3 text-slate-500">Read the letter, then sign below to accept it.</p>
      <a href="/api/onboarding/offer" target="_blank" rel="noreferrer" className={`${btn.ghost} mb-4 w-full`}>
        Open offer letter (PDF)
      </a>
      <SignaturePad onChange={setSig} label="Sign here with your finger" />
      <label className="mt-3 flex items-start gap-3 text-slate-700">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5" />
        <span>I have read the offer letter and I accept it.</span>
      </label>
      <button
        type="button"
        disabled={!sig || !agree || busy !== null}
        onClick={() => call("/api/onboarding/offer/sign", { signature: sig })}
        className={`${btn.primary} mt-4 w-full`}
      >
        {busy === "/api/onboarding/offer/sign" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Sign and continue
      </button>
    </>
  );
}

function DocumentsList({ view, setError, call }: { view: OnboardingView; setError: (m: string) => void; call: Api }) {
  const router = useRouter();
  const [working, setWorking] = useState<string | null>(null);
  async function pick(key: string, file: File | undefined) {
    if (!file) return;
    setWorking(key);
    setError("");
    try {
      const p = await prepareFile(file);
      const res = await fetch("/api/onboarding/documents", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, ...p }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Upload failed. Try again.");
      else router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed. Try again.");
    } finally {
      setWorking(null);
    }
  }
  void call;
  const experienced = view.details?.experience === "experienced";
  return (
    <>
    {!experienced && <p className="mb-3 text-xs text-slate-500">Previous-job documents are not needed because you said you are a fresher.</p>}
    <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
      {DOCUMENTS.filter((d) => documentApplies(d, view.details)).map((d) => {
        const up = view.uploaded.find((u) => u.key === d.key);
        return (
          <li key={d.key} className="px-3 py-3">
            <p className="font-medium text-navy-900">
              {d.label} {!d.required && <span className="font-normal text-slate-400">(optional)</span>}
            </p>
            <p className="text-xs text-slate-500">{d.hint}</p>
            {up && <p className="mt-1 text-xs text-emerald-700">✓ Uploaded ({Math.max(1, Math.round(up.size / 1024))} KB)</p>}
            <label className={`${btn.ghost} mt-2 w-full cursor-pointer`}>
              {working === d.key ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {up ? "Replace file" : "Choose photo or PDF"}
              <input type="file" accept="image/*,application/pdf" className="sr-only" disabled={working !== null} onChange={(e) => { void pick(d.key, e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {d.experienceOnly && !up && <MissingReason docKey={d.key} saved={view.missingDocs[d.key] ?? ""} setError={setError} />}
          </li>
        );
      })}
    </ul>
    </>
  );
}

/** "I don't have this": a reason the admin reads before deciding. */
function MissingReason({ docKey, saved, setError }: { docKey: string; saved: string; setError: (m: string) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(saved);
  const [saving, setSaving] = useState(false);
  async function save(reason: string) {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/onboarding/documents/missing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: docKey, reason }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Could not save. Try again.");
      else {
        setOpen(false);
        if (reason === "") setText("");
        router.refresh();
      }
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }
  if (saved && !open) {
    return (
      <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
        <p>
          <span className="font-semibold">Not provided. Your reason:</span> {saved}
        </p>
        <div className="mt-1 flex gap-3">
          <button type="button" onClick={() => setOpen(true)} className="font-medium underline">
            Edit reason
          </button>
          <button type="button" disabled={saving} onClick={() => save("")} className="font-medium underline">
            Remove (I will upload it)
          </button>
        </div>
      </div>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-sm font-medium text-brand-700 underline">
        I don&rsquo;t have this document
      </button>
    );
  }
  return (
    <div className="mt-2">
      <label className="block text-xs text-slate-600">
        Why can&rsquo;t you provide it? The administrator will read this and decide.
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={300} rows={2} placeholder="e.g. Misplaced it, the company has closed" className={`${input} mt-1 py-2`} />
      </label>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" disabled={saving || text.trim().length < MIN_REASON_CHARS} onClick={() => save(text)} className={btn.primary}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Save reason
        </button>
        <button type="button" onClick={() => setOpen(false)} className={btn.ghost}>
          Cancel
        </button>
      </div>
      {text.trim().length < MIN_REASON_CHARS && <p className="mt-1 text-xs text-slate-500">At least {MIN_REASON_CHARS} characters.</p>}
    </div>
  );
}

function DocumentsStep({ view, call, busy, setError }: { view: OnboardingView; call: Api; busy: string | null; setError: (m: string) => void }) {
  const experienced = view.details?.experience === "experienced";
  const ready = DOCUMENTS.filter((d) => d.required && documentApplies(d, view.details)).every(
    (d) => view.uploaded.some((u) => u.key === d.key) || (d.experienceOnly && Boolean(view.missingDocs[d.key])),
  );
  return (
    <>
      <h2 className="mb-1 text-base font-semibold text-navy-900">Upload your documents</h2>
      <p className="mb-4 text-slate-500">Photos are made smaller automatically. PDFs must be under 700 KB.</p>
      <DocumentsList view={view} setError={setError} call={call} />
      <button type="button" disabled={!ready || busy !== null} onClick={() => call("/api/onboarding/documents/done")} className={`${btn.primary} mt-4 w-full`}>
        {busy === "/api/onboarding/documents/done" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Continue
      </button>
      {!ready && <p className="mt-2 text-xs text-slate-500">Upload every required document to continue. For previous-job papers you do not have, tap &ldquo;I don&rsquo;t have this document&rdquo; and give a reason.</p>}
    </>
  );
}

function TermsStep({ view, call, busy }: { view: OnboardingView; call: Api; busy: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(false);
  const [agree, setAgree] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (el && el.scrollHeight - el.clientHeight < 8) setAtEnd(true);
  }, []);
  return (
    <>
      <h2 className="mb-1 text-base font-semibold text-navy-900">{TERMS_TITLE}</h2>
      {view.failedAttempts > 0 && (
        <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">Some quiz answers were wrong. Read the terms again carefully, then try the quiz again.</p>
      )}
      <a href="/api/onboarding/rules" target="_blank" rel="noreferrer" className="mb-3 inline-block text-sm font-medium text-brand-700 underline">
        Open the official PDF
      </a>
      <div
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 8) setAtEnd(true);
        }}
        className="max-h-[28rem] space-y-5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3"
        tabIndex={0}
      >
        {TERMS.map((t) => (
          <section key={t.heading}>
            <h3 className="font-semibold text-navy-900">{t.heading}</h3>
            <ul className="mt-1 list-disc space-y-1.5 pl-5 leading-6">
              {t.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {!atEnd && <p className="mt-2 text-xs text-slate-500">Scroll to the end to continue.</p>}
      <label className="mt-3 flex items-start gap-3">
        <input type="checkbox" disabled={!atEnd} checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5" />
        <span>I have read and I agree to these terms and conditions.</span>
      </label>
      <button type="button" disabled={!agree || busy !== null} onClick={() => call("/api/onboarding/terms")} className={`${btn.primary} mt-4 w-full`}>
        {busy === "/api/onboarding/terms" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Continue to quiz
      </button>
    </>
  );
}

function QuizStep({ call, busy }: { call: Api; busy: string | null }) {
  const [answers, setAnswers] = useState<(number | null)[]>(QUIZ.map(() => null));
  const done = answers.every((a) => a !== null);
  return (
    <>
      <h2 className="mb-1 text-base font-semibold text-navy-900">Quick quiz</h2>
      <p className="mb-4 text-slate-500">Every answer must be correct. If any is wrong, you will read the terms again and retry.</p>
      <div className="space-y-5">
        {QUIZ.map((q, qi) => (
          <fieldset key={q.question}>
            <legend className="font-medium text-navy-900">
              {qi + 1}. {q.question}
            </legend>
            <div className="mt-2 space-y-2">
              {q.options.map((o, oi) => (
                <label key={o} className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 px-3">
                  <input type="radio" name={`q${qi}`} checked={answers[qi] === oi} onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))} className="h-5 w-5" />
                  <span>{o}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <button type="button" disabled={!done || busy !== null} onClick={() => call("/api/onboarding/quiz", { answers })} className={`${btn.primary} mt-5 w-full`}>
        {busy === "/api/onboarding/quiz" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Submit answers
      </button>
    </>
  );
}

function FixStep({ view, call, busy, setError }: { view: OnboardingView; call: Api; busy: string | null; setError: (m: string) => void }) {
  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
        <span className="font-semibold">Please fix this and send again:</span> {view.changesNote}
      </p>
      {view.offer && !view.offer.signed && <OfferStep call={call} busy={busy} />}
      <section>
        <h2 className="mb-3 text-base font-semibold text-navy-900">Your details</h2>
        <DetailsForm view={view} call={call} busy={busy} submitLabel="Save changes" />
      </section>
      <section>
        <h2 className="mb-3 text-base font-semibold text-navy-900">Your documents</h2>
        <DocumentsList view={view} setError={setError} call={call} />
      </section>
      <button type="button" disabled={busy !== null} onClick={() => call("/api/onboarding/resubmit")} className={`${btn.primary} w-full`}>
        {busy === "/api/onboarding/resubmit" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Send again for approval
      </button>
    </div>
  );
}
