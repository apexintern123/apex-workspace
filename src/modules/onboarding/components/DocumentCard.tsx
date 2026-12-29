"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { btn } from "@/components/ui/styles";

export type TypedValue = { label: string; value: string; spaced?: boolean };

/** A document next to what the person typed about it, so the reviewer can compare both on one screen. */
export function DocumentCard({ uid, docKey, label, mime, typed }: { uid: string; docKey: string; label: string; mime: string; typed: TypedValue[] }) {
  const [open, setOpen] = useState(false);
  const url = `/api/admin/onboarding/${uid}/doc/${docKey}`;
  const group = (v: string) => v.replace(/(\d{4})(?=\d)/g, "$1 "); // 1234 5678 9012, as printed on the card
  return (
    <li className="py-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-navy-900">{label}</span>
        <button type="button" onClick={() => setOpen((o) => !o)} className={btn.ghost}>
          {open ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          {open ? "Hide" : "Compare"}
        </button>
      </div>
      {open && (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-800">What they typed</p>
            <dl className="space-y-2">
              {typed.map((t) => (
                <div key={t.label}>
                  <dt className="text-xs text-slate-500">{t.label}</dt>
                  <dd className="break-words text-base font-semibold text-navy-900">{t.value ? (t.spaced ? group(t.value) : t.value) : "-"}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-slate-500">Check that every value above matches the document.</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            {mime === "application/pdf" ? (
              <>
                <object data={url} type="application/pdf" className="h-96 w-full rounded">
                  <p className="p-3 text-sm text-slate-600">This PDF can&apos;t be shown here.</p>
                </object>
                <a href={url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium text-brand-700 underline">
                  Open PDF in a new tab
                </a>
              </>
            ) : (
              <a href={url} target="_blank" rel="noreferrer" title="Open full size">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`${label} uploaded by the employee`} className="max-h-[32rem] w-full rounded object-contain" />
              </a>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
