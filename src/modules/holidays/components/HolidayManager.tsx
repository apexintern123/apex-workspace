"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { useDialog } from "@/components/ui/useDialog";
import type { HolidayRow } from "../server/service";

const dayName = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function HolidayManager({ year, rows }: { year: string; rows: HolidayRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { ask, dialog } = useDialog();

  async function call(url: string, body: unknown, key: string) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Something went wrong. Try again.");
      else router.refresh();
      return res.ok;
    } catch {
      setError("Network problem. Check your connection and try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {dialog}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          if (await call("/api/admin/holidays", { date: f.get("date"), name: f.get("name") }, "add")) form.reset();
        }}
        className={`${card} mb-6 grid gap-3 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-end`}
      >
        <label className="text-sm text-slate-600">
          Date
          <input type="date" name="date" required min={`${year}-01-01`} max={`${year}-12-31`} className={`${input} mt-1`} />
        </label>
        <label className="text-sm text-slate-600">
          Holiday name
          <input name="name" required minLength={2} maxLength={80} placeholder="e.g. Company foundation day" className={`${input} mt-1`} />
        </label>
        <button type="submit" disabled={busy === "add"} className={btn.primary}>
          {busy === "add" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Add holiday
        </button>
      </form>
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {rows.length === 0 ? (
        <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No holidays added for {year}.</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-200`}>
          {rows.map((r) => (
            <li key={r.date} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-navy-900">{r.name}</p>
                <p className="text-sm text-slate-500">{dayName(r.date)}</p>
              </div>
              <button
                type="button"
                disabled={busy === r.date}
                onClick={async () => (await ask({ title: `Remove ${r.name}?`, message: dayName(r.date), confirmLabel: "Remove", danger: true })) && call(`/api/admin/holidays/${r.date}/remove`, {}, r.date)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                aria-label={`Remove ${r.name}`}
              >
                {busy === r.date ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
