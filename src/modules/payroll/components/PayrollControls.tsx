"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, LockOpen } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { useDialog } from "@/components/ui/useDialog";
import { formatDateKey } from "@/lib/time";
import { PAY_MODES, PAY_MODE_LABEL, type PayMode, type PaidInfo } from "../runs";

function useCall() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function call(url: string, body: unknown, key: string): Promise<boolean> {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError("Network problem. Check your connection and try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }
  return { busy, error, call };
}

type Props = {
  month: string;
  monthLabel: string;
  closed: { by: string; at: string | null } | null;
  /** The month has finished, so it can be closed. */
  canClose: boolean;
  canReopen: boolean;
  today: string;
  unpaidCount: number;
};

/** Close the month after checking it, then record the payment. */
export function PayrollControls({ month, monthLabel, closed, canClose, canReopen, today, unpaidCount }: Props) {
  const { busy, error, call } = useCall();
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState<PayMode>("bank");
  const { ask, dialog } = useDialog();

  return (
    <div className={`${card} mb-4 p-4`}>
      {dialog}
      {!closed ? (
        <>
          <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <LockOpen className="h-4 w-4 text-amber-600" aria-hidden /> Open: these numbers can still change
          </p>
          {canClose ? (
            <>
              <p className="mt-1 text-sm text-slate-600">Check the figures, then close {monthLabel}. After that, salary or attendance changes can&rsquo;t alter what was paid.</p>
              <button
                type="button"
                disabled={busy === "close"}
                onClick={async () => (await ask({ title: `Close ${monthLabel}?`, message: "The figures will be frozen.", confirmLabel: "Close month" })) && call(`/api/admin/payroll/${month}/close`, {}, "close")}
                className={`${btn.primary} mt-3 w-full sm:w-auto`}
              >
                {busy === "close" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />} Close {monthLabel}
              </button>
            </>
          ) : (
            <p className="mt-1 text-sm text-slate-600">You can close this month after its last day.</p>
          )}
        </>
      ) : (
        <>
          <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
            <Lock className="h-4 w-4 text-emerald-700" aria-hidden /> Closed{closed.at ? ` on ${formatDateKey(closed.at.slice(0, 10))}` : ""} by {closed.by}
          </p>
          <p className="mt-1 text-sm text-slate-600">These figures are frozen.</p>
          {unpaidCount > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                call(`/api/admin/payroll/${month}/paid`, { date, mode }, "all");
              }}
              className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <label className="text-sm text-slate-600">
                Payment date
                <input type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${input} mt-1`} />
              </label>
              <label className="text-sm text-slate-600">
                Paid by
                <select value={mode} onChange={(e) => setMode(e.target.value as PayMode)} className={`${input} mt-1`}>
                  {PAY_MODES.map((m) => (
                    <option key={m} value={m}>
                      {PAY_MODE_LABEL[m]}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={busy === "all"} className={btn.primary}>
                {busy === "all" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Mark {unpaidCount} as paid
              </button>
            </form>
          )}
          {unpaidCount === 0 && <p className="mt-2 text-sm text-emerald-700">Everyone is marked as paid.</p>}
          {canReopen && (
            <button
              type="button"
              disabled={busy === "reopen"}
              onClick={async () => (await ask({ title: `Reopen ${monthLabel}?`, message: "The frozen figures and paid marks are thrown away and the month is calculated live again.", confirmLabel: "Reopen", danger: true })) && call(`/api/admin/payroll/${month}/reopen`, {}, "reopen")}
              className="mt-3 min-h-11 text-sm font-medium text-red-700 underline"
            >
              Reopen this month (admin)
            </button>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** One person's payment status inside a closed month. */
export function PaidRow({ month, uid, paid, today }: { month: string; uid: string; paid: PaidInfo | null; today: string }) {
  const { busy, error, call } = useCall();
  const [date, setDate] = useState(today);
  const [mode, setMode] = useState<PayMode>("bank");

  if (paid) {
    return (
      <p className="mt-2 text-xs text-emerald-700">
        Paid on {formatDateKey(paid.date)} · {PAY_MODE_LABEL[paid.mode]}
      </p>
    );
  }
  return (
    <details className="mt-2">
      <summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-brand-700">Not paid yet. Mark as paid</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          call(`/api/admin/payroll/${month}/paid`, { uid, date, mode }, uid);
        }}
        className="grid gap-2 pb-1"
      >
        <input type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Payment date" className={input} />
        <select value={mode} onChange={(e) => setMode(e.target.value as PayMode)} aria-label="Paid by" className={input}>
          {PAY_MODES.map((m) => (
            <option key={m} value={m}>
              {PAY_MODE_LABEL[m]}
            </option>
          ))}
        </select>
        <button type="submit" disabled={busy === uid} className={btn.ghost}>
          {busy === uid && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Save payment
        </button>
        {error && (
          <p role="alert" className="text-xs text-red-700">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}
