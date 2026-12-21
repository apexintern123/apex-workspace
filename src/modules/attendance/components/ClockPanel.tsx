"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn, LogOut } from "lucide-react";
import { formatDuration, formatHms, formatIstClock, formatIstLongDate } from "@/lib/time";

type Props = {
  name: string;
  activeSince: string | null; // ISO time of the open session's clock-in, from the server
  completedSeconds: number; // sessions already finished today
  serverNow: string; // ISO server time when the page was rendered
};

/**
 * Display only. The official clock-in time and duration are always set by the server;
 * the browser clock is used just to tick the timer, corrected by the server's time.
 */
export function ClockPanel({ name, activeSince, completedSeconds, serverNow }: Props) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.parse(serverNow));
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const offset = Date.parse(serverNow) - Date.now();
    setNow(Date.now() + offset);
    const id = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(id);
  }, [serverNow]);

  const working = activeSince !== null;
  const elapsed = working ? Math.max(0, Math.floor((now - Date.parse(activeSince)) / 1000)) : 0;
  const todayTotal = completedSeconds + elapsed;

  async function act() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(working ? "/api/attendance/clock-out" : "/api/attendance/clock-in", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Something went wrong. Try again.");
      startTransition(() => router.refresh());
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const loading = busy || pending;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
      <p className="text-sm text-slate-500">{formatIstLongDate(new Date(now))}</p>
      <p className="mt-1 text-lg font-medium text-navy-900" suppressHydrationWarning>
        {formatIstClock(new Date(now))}
      </p>

      <div className="mt-6 flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
            working ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${working ? "bg-emerald-500" : "bg-slate-400"}`} />
          {working ? "Working" : "Not clocked in"}
        </span>
        <span className="truncate text-sm text-slate-500">{name}</span>
      </div>

      <p
        className="mt-4 font-mono text-5xl font-semibold tracking-tight text-navy-900 sm:text-6xl"
        aria-live="off"
        suppressHydrationWarning
      >
        {formatHms(elapsed)}
      </p>
      <p className="mt-1 text-sm text-slate-500">{working ? "Current session" : "No active session"}</p>

      <button
        type="button"
        onClick={act}
        disabled={loading}
        className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-base font-semibold text-white transition-colors disabled:opacity-60 ${
          working ? "bg-red-700 hover:bg-red-800" : "bg-brand-600 hover:bg-brand-700"
        }`}
      >
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
        ) : working ? (
          <LogOut className="h-5 w-5" aria-hidden />
        ) : (
          <LogIn className="h-5 w-5" aria-hidden />
        )}
        {working ? "Clock out" : "Clock in"}
      </button>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-6 border-t border-slate-200 pt-4">
        <p className="text-sm text-slate-500">Today&rsquo;s total</p>
        <p className="text-xl font-semibold text-navy-900" suppressHydrationWarning>
          {formatDuration(todayTotal)}
        </p>
      </div>
    </section>
  );
}
