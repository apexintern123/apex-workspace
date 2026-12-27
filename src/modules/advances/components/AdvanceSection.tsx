"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { StatusChip } from "@/components/ui/StatusChip";
import { formatInr, monthRange } from "@/modules/payroll/month";
import type { AdvanceRow } from "../types";

type Eligibility = { ok: boolean; reason: string; max: number };
type Msg = { ok: boolean; text: string } | null;

export function AdvanceSection({ items, eligibility }: { items: AdvanceRow[]; eligibility: Eligibility }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  async function call(url: string, body: unknown, key: string, okText: string): Promise<boolean> {
    setBusy(key);
    setMsg(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Something went wrong. Try again." });
        return false;
      }
      setMsg({ ok: true, text: okText });
      router.refresh();
      return true;
    } catch {
      setMsg({ ok: false, text: "Network problem. Check your connection and try again." });
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await call("/api/advances", { amount: Number(f.get("amount")), reason: f.get("reason") }, "new", "Sent. HR reviews it first, then an admin decides.");
    if (ok) form.reset();
  }

  return (
    <>
      {eligibility.ok ? (
        <form onSubmit={submit} className={`${card} mb-6 grid gap-3 p-4`}>
          <h2 className="text-sm font-semibold text-navy-900">Ask for a salary advance</h2>
          <p className="text-sm text-slate-600">
            You can ask for up to <strong>{formatInr(eligibility.max)}</strong>. If approved, the full amount is cut from next month&rsquo;s salary.
          </p>
          <label className="text-sm text-slate-600">
            Amount (₹)
            <input name="amount" type="number" inputMode="decimal" min="1" max={eligibility.max} step="any" required className={`${input} mt-1`} placeholder="e.g. 5000" />
          </label>
          <label className="text-sm text-slate-600">
            Why do you need it?
            <textarea name="reason" required minLength={3} maxLength={300} rows={3} className={`${input} mt-1 py-2`} />
          </label>
          <button type="submit" disabled={busy === "new"} className={btn.primary}>
            {busy === "new" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Send for approval
          </button>
          {msg && (
            <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
              {msg.text}
            </p>
          )}
        </form>
      ) : (
        <p className={`${card} mb-6 px-4 py-4 text-sm text-slate-600`}>{eligibility.reason}</p>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">My advances</h2>
      {items.length === 0 ? (
        <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No advances yet.</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-200`}>
          {items.map((x) => (
            <li key={x.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold text-navy-900">{formatInr(x.amount)}</p>
                <StatusChip status={x.status} />
              </div>
              <p className="mt-1 break-words text-sm text-slate-700">{x.reason}</p>
              {x.status === "approved" && x.payrollMonth && <p className="mt-1 text-xs text-emerald-700">Cut from the {monthRange(x.payrollMonth).label} salary.</p>}
              {x.status === "rejected" && x.decisionNote && <p className="mt-1 text-xs text-red-700">Reason: {x.decisionNote}</p>}
              {x.status === "pending" && (
                <button type="button" disabled={busy === x.id} onClick={() => call(`/api/advances/${x.id}/withdraw`, {}, x.id, "Request withdrawn.")} className={`${btn.ghost} mt-2`}>
                  Withdraw
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
