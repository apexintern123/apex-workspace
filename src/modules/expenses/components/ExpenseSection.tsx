"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { StatusChip } from "@/components/ui/StatusChip";
import { formatDateKey } from "@/lib/time";
import { EXPENSE_CATEGORIES } from "@/lib/validation/expenses";
import { formatInr, monthRange } from "@/modules/payroll/month";
import type { ExpenseRow } from "../types";

type Msg = { ok: boolean; text: string } | null;

export function ExpenseSection({ today, items }: { today: string; items: ExpenseRow[] }) {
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
    const ok = await call(
      "/api/expenses",
      { amount: Number(f.get("amount")), date: f.get("date"), category: f.get("category"), note: f.get("note") },
      "new",
      "Sent for approval.",
    );
    if (ok) form.reset();
  }

  return (
    <>
      <form onSubmit={submit} className={`${card} mb-6 grid gap-3 p-4 sm:grid-cols-2`}>
        <h2 className="text-sm font-semibold text-navy-900 sm:col-span-2">New expense claim</h2>
        <label className="text-sm text-slate-600">
          Amount (₹)
          <input name="amount" type="number" inputMode="decimal" min="1" step="any" required className={`${input} mt-1`} placeholder="e.g. 450" />
        </label>
        <label className="text-sm text-slate-600">
          Date of expense
          <input name="date" type="date" required max={today} defaultValue={today} className={`${input} mt-1`} />
        </label>
        <label className="text-sm text-slate-600 sm:col-span-2">
          Category
          <select name="category" required defaultValue={EXPENSE_CATEGORIES[0]} className={`${input} mt-1`}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-600 sm:col-span-2">
          What was it for?
          <textarea name="note" required minLength={3} maxLength={300} rows={3} className={`${input} mt-1 py-2`} placeholder="e.g. Petrol for customer visit to Pune" />
        </label>
        <button type="submit" disabled={busy === "new"} className={`${btn.primary} sm:col-span-2`}>
          {busy === "new" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Send for approval
        </button>
        {msg && (
          <p role={msg.ok ? "status" : "alert"} className={`text-sm sm:col-span-2 ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
            {msg.text}
          </p>
        )}
      </form>

      <h2 className="mb-3 text-sm font-semibold text-navy-900">My claims</h2>
      {items.length === 0 ? (
        <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No claims yet.</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-200`}>
          {items.map((x) => (
            <li key={x.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">{formatInr(x.amount)}</p>
                  <p className="text-sm text-slate-500">
                    {x.category} · {formatDateKey(x.date)}
                  </p>
                </div>
                <StatusChip status={x.status} />
              </div>
              <p className="mt-1 break-words text-sm text-slate-700">{x.note}</p>
              {x.status === "approved" && x.payrollMonth && <p className="mt-1 text-xs text-emerald-700">Paid with the {monthRange(x.payrollMonth).label} payroll.</p>}
              {x.status === "rejected" && x.decisionNote && <p className="mt-1 text-xs text-red-700">Reason: {x.decisionNote}</p>}
              {x.status === "pending" && (
                <button
                  type="button"
                  disabled={busy === x.id}
                  onClick={() => call(`/api/expenses/${x.id}/withdraw`, {}, x.id, "Claim withdrawn.")}
                  className={`${btn.ghost} mt-2`}
                >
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
