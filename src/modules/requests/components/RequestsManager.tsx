"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { StatusChip } from "@/components/ui/StatusChip";
import { formatDateKey } from "@/lib/time";
import type { ExpenseRow } from "@/modules/expenses/types";
import type { LeaveRow } from "@/modules/leave/types";
import { formatInr, monthRange } from "@/modules/payroll/month";

type Props = { expenses: ExpenseRow[]; leaves: LeaveRow[]; recentExpenses: ExpenseRow[]; recentLeaves: LeaveRow[] };

const range = (l: LeaveRow) => (l.from === l.to ? formatDateKey(l.from) : `${formatDateKey(l.from)} to ${formatDateKey(l.to)}`);

export function RequestsManager({ expenses, leaves, recentExpenses, recentLeaves }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [paid, setPaid] = useState<Record<string, boolean>>({});

  async function decide(kind: "expenses" | "leaves", id: string, decision: "approve" | "reject") {
    setBusy(id);
    setError(null);
    try {
      const body: Record<string, unknown> = { decision, note: notes[id] || undefined };
      if (kind === "leaves" && decision === "approve") body.paid = paid[id] ?? true;
      const res = await fetch(`/api/admin/${kind}/${id}/decide`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Something went wrong. Try again.");
      else router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  const noteBox = (id: string) => (
    <input
      value={notes[id] ?? ""}
      onChange={(e) => setNotes({ ...notes, [id]: e.target.value })}
      maxLength={300}
      placeholder="Note (shown to them if you reject)"
      aria-label="Note"
      className={`${input} mt-2`}
    />
  );
  const spin = (id: string) => busy === id && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />;

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Expense claims waiting ({expenses.length})</h2>
      {expenses.length === 0 ? (
        <p className={`${card} mb-8 px-4 py-6 text-center text-sm text-slate-500`}>Nothing waiting.</p>
      ) : (
        <ul className={`${card} mb-8 divide-y divide-slate-200`}>
          {expenses.map((x) => (
            <li key={x.id} className="px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">
                    {x.name} <span className="font-normal text-slate-400">· {x.employeeId}</span>
                  </p>
                  <p className="text-sm text-slate-500">
                    {x.category} · {formatDateKey(x.date)}
                  </p>
                </div>
                <p className="shrink-0 text-lg font-semibold text-navy-900">{formatInr(x.amount)}</p>
              </div>
              <p className="mt-1 break-words text-sm text-slate-700">{x.note}</p>
              {noteBox(x.id)}
              <p className="mt-2 text-xs text-slate-500">Approving adds {formatInr(x.amount)} to this month&rsquo;s payroll.</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" disabled={busy === x.id} onClick={() => decide("expenses", x.id, "approve")} className={btn.primary}>
                  {spin(x.id)} Approve
                </button>
                <button type="button" disabled={busy === x.id} onClick={() => decide("expenses", x.id, "reject")} className={btn.ghost}>
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Leave requests waiting ({leaves.length})</h2>
      {leaves.length === 0 ? (
        <p className={`${card} mb-8 px-4 py-6 text-center text-sm text-slate-500`}>Nothing waiting.</p>
      ) : (
        <ul className={`${card} mb-8 divide-y divide-slate-200`}>
          {leaves.map((x) => (
            <li key={x.id} className="px-4 py-4">
              <p className="font-semibold text-navy-900">
                {x.name} <span className="font-normal text-slate-400">· {x.employeeId}</span>
              </p>
              <p className="text-sm text-slate-500">
                {range(x)} · {x.days} {x.days === 1 ? "day" : "days"}
              </p>
              <p className="mt-1 break-words text-sm text-slate-700">{x.reason}</p>
              <label className="mt-3 block text-sm text-slate-600">
                If approved, the leave is
                <select
                  value={(paid[x.id] ?? true) ? "paid" : "unpaid"}
                  onChange={(e) => setPaid({ ...paid, [x.id]: e.target.value === "paid" })}
                  className={`${input} mt-1`}
                >
                  <option value="paid">Paid (counts as a worked day)</option>
                  <option value="unpaid">Unpaid (no pay for these days)</option>
                </select>
              </label>
              {noteBox(x.id)}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" disabled={busy === x.id} onClick={() => decide("leaves", x.id, "approve")} className={btn.primary}>
                  {spin(x.id)} Approve
                </button>
                <button type="button" disabled={busy === x.id} onClick={() => decide("leaves", x.id, "reject")} className={btn.ghost}>
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Recently decided</h2>
      {recentExpenses.length + recentLeaves.length === 0 ? (
        <p className={`${card} px-4 py-6 text-center text-sm text-slate-500`}>Nothing decided yet.</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-200`}>
          {recentExpenses.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-navy-900">
                  {x.name}: expense {formatInr(x.amount)}
                </p>
                <p className="text-slate-500">
                  {x.category} · {formatDateKey(x.date)}
                  {x.payrollMonth && ` · paid with ${monthRange(x.payrollMonth).label} payroll`}
                </p>
              </div>
              <StatusChip status={x.status} />
            </li>
          ))}
          {recentLeaves.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-navy-900">{x.name}: leave</p>
                <p className="text-slate-500">
                  {range(x)}
                  {x.status === "approved" && x.paid !== null && (x.paid ? " · paid" : " · unpaid")}
                </p>
              </div>
              <StatusChip status={x.status} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
