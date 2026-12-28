"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { StatusChip } from "@/components/ui/StatusChip";
import { formatDateKey, formatIstTime } from "@/lib/time";
import type { CorrectionRow } from "@/modules/corrections/types";
import type { AdvanceRow } from "@/modules/advances/types";
import type { ExpenseRow } from "@/modules/expenses/types";
import type { LeaveRow } from "@/modules/leave/types";
import { formatInr, monthRange } from "@/modules/payroll/month";
import type { HrReview, RequestKind } from "../types";

type Props = {
  role: "admin" | "hr";
  myUid: string;
  expenses: ExpenseRow[];
  leaves: LeaveRow[];
  advances: AdvanceRow[];
  corrections: CorrectionRow[];
  recentExpenses: ExpenseRow[];
  recentLeaves: LeaveRow[];
  recentAdvances: AdvanceRow[];
};

const range = (l: LeaveRow) => (l.from === l.to ? formatDateKey(l.from) : `${formatDateKey(l.from)} to ${formatDateKey(l.to)}`);

/** What HR said, shown to the admin and to HR. */
function HrLine({ hr, role }: { hr: HrReview; role: "admin" | "hr" }) {
  if (hr.stage === "skipped") return <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">This is HR&rsquo;s own request, so an admin decides.</p>;
  if (hr.stage === "pending")
    return <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{role === "admin" ? "HR hasn’t reviewed this yet." : "Waiting for your review."}</p>;
  const yes = hr.stage === "recommended";
  return (
    <p className={`mt-2 rounded-lg px-3 py-2 text-xs ${yes ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
      <strong>{hr.byName || "HR"}</strong> {yes ? "recommends approving." : "does not recommend approving."}
      {hr.note && <> “{hr.note}”</>}
    </p>
  );
}

export function RequestsManager({ role, myUid, expenses, leaves, advances, corrections, recentExpenses, recentLeaves, recentAdvances }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [paid, setPaid] = useState<Record<string, boolean>>({});

  async function post(url: string, body: unknown, id: string) {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Something went wrong. Try again.");
      else router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }

  function decide(kind: RequestKind, id: string, decision: "approve" | "reject") {
    const body: Record<string, unknown> = { decision, note: notes[id] || undefined };
    if (kind === "leaves" && decision === "approve") body.paid = paid[id] ?? true;
    return post(`/api/admin/${kind}/${id}/decide`, body, id);
  }
  const review = (kind: RequestKind, id: string, recommend: boolean) => post(`/api/admin/review/${kind}/${id}`, { recommend, note: notes[id] ?? "" }, id);

  const spin = (id: string) => busy === id && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />;

  /** The buttons at the bottom of a waiting card, depending on who is looking. */
  function actions(kind: RequestKind, id: string, ownerUid: string, hr: HrReview, extra?: React.ReactNode) {
    const noteBox = (placeholder: string) => (
      <input
        value={notes[id] ?? ""}
        onChange={(e) => setNotes({ ...notes, [id]: e.target.value })}
        maxLength={300}
        placeholder={placeholder}
        aria-label="Note"
        className={`${input} mt-2`}
      />
    );
    if (role === "admin") {
      return (
        <>
          {extra}
          {noteBox("Note (shown to them if you reject)")}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={busy === id} onClick={() => decide(kind, id, "approve")} className={btn.primary}>
              {spin(id)} Approve
            </button>
            <button type="button" disabled={busy === id} onClick={() => decide(kind, id, "reject")} className={btn.ghost}>
              Reject
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Your decision is final, even if it differs from HR.</p>
        </>
      );
    }
    if (ownerUid === myUid || hr.stage === "skipped") return <p className="mt-2 text-xs text-slate-500">Waiting for an admin.</p>;
    return (
      <>
        {noteBox("Your note for the admin (needed if you don’t recommend)")}
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" disabled={busy === id} onClick={() => review(kind, id, true)} className={btn.primary}>
            {spin(id)} Recommend
          </button>
          <button type="button" disabled={busy === id} onClick={() => review(kind, id, false)} className={btn.ghost}>
            Don&rsquo;t approve
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">This goes to the admin, who makes the final decision.</p>
      </>
    );
  }

  const head = (x: { name: string; employeeId: string }) => (
    <p className="font-semibold text-navy-900">
      {x.name} <span className="font-normal text-slate-400">· {x.employeeId}</span>
    </p>
  );
  const empty = <p className={`${card} mb-8 px-4 py-6 text-center text-sm text-slate-500`}>Nothing waiting.</p>;

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Clock-out corrections waiting ({corrections.length})</h2>
      {corrections.length === 0 ? (
        empty
      ) : (
        <ul className={`${card} mb-8 divide-y divide-slate-200`}>
          {corrections.map((x) => (
            <li key={x.id} className="px-4 py-4">
              {head(x)}
              <p className="text-sm text-slate-500">
                {formatDateKey(x.dateKey)} · clocked in {formatIstTime(new Date(x.clockIn))}, says they left at {formatIstTime(new Date(x.clockOut))}
              </p>
              <p className="mt-1 break-words text-sm text-slate-700">{x.note}</p>
              <input
                value={notes[x.id] ?? ""}
                onChange={(e) => setNotes({ ...notes, [x.id]: e.target.value })}
                maxLength={300}
                placeholder="Note (needed to reject or waive)"
                aria-label="Note"
                className={`${input} mt-2`}
              />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" disabled={busy === x.id} onClick={() => post(`/api/admin/corrections/${x.id}/decide`, { decision: "approve", note: notes[x.id] ?? "" }, x.id)} className={btn.primary}>
                  {spin(x.id)} Approve
                </button>
                <button type="button" disabled={busy === x.id} onClick={() => post(`/api/admin/corrections/${x.id}/decide`, { decision: "reject", note: notes[x.id] ?? "" }, x.id)} className={btn.ghost}>
                  Reject
                </button>
              </div>
              <button
                type="button"
                disabled={busy === x.id}
                onClick={() => post(`/api/admin/corrections/${x.id}/decide`, { decision: "approve", waive: true, note: notes[x.id] ?? "" }, x.id)}
                className={`${btn.ghost} mt-2 w-full`}
              >
                Approve and waive the penalty
              </button>
              <p className="mt-2 text-xs text-slate-500">Approving fixes the clock-out time. The miss still counts toward the monthly warning unless you waive it.</p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Expense claims waiting ({expenses.length})</h2>
      {expenses.length === 0 ? (
        empty
      ) : (
        <ul className={`${card} mb-8 divide-y divide-slate-200`}>
          {expenses.map((x) => (
            <li key={x.id} className="px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {head(x)}
                  <p className="text-sm text-slate-500">
                    {x.category} · {formatDateKey(x.date)}
                  </p>
                </div>
                <p className="shrink-0 text-lg font-semibold text-navy-900">{formatInr(x.amount)}</p>
              </div>
              <p className="mt-1 break-words text-sm text-slate-700">{x.note}</p>
              <HrLine hr={x.hr} role={role} />
              {actions("expenses", x.id, x.uid, x.hr, <p className="mt-2 text-xs text-slate-500">Approving adds {formatInr(x.amount)} to this month&rsquo;s payroll.</p>)}
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Leave requests waiting ({leaves.length})</h2>
      {leaves.length === 0 ? (
        empty
      ) : (
        <ul className={`${card} mb-8 divide-y divide-slate-200`}>
          {leaves.map((x) => (
            <li key={x.id} className="px-4 py-4">
              {head(x)}
              <p className="text-sm text-slate-500">
                {range(x)} · {x.days} {x.days === 1 ? "day" : "days"}
              </p>
              <p className="mt-1 break-words text-sm text-slate-700">{x.reason}</p>
              <HrLine hr={x.hr} role={role} />
              {actions(
                "leaves",
                x.id,
                x.uid,
                x.hr,
                <label className="mt-3 block text-sm text-slate-600">
                  If approved, the leave is
                  <select value={(paid[x.id] ?? true) ? "paid" : "unpaid"} onChange={(e) => setPaid({ ...paid, [x.id]: e.target.value === "paid" })} className={`${input} mt-1`}>
                    <option value="paid">Paid (counts as a worked day)</option>
                    <option value="unpaid">Unpaid (no pay for these days)</option>
                  </select>
                </label>,
              )}
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Salary advances waiting ({advances.length})</h2>
      {advances.length === 0 ? (
        empty
      ) : (
        <ul className={`${card} mb-8 divide-y divide-slate-200`}>
          {advances.map((x) => (
            <li key={x.id} className="px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">{head(x)}</div>
                <p className="shrink-0 text-lg font-semibold text-navy-900">{formatInr(x.amount)}</p>
              </div>
              <p className="mt-1 break-words text-sm text-slate-700">{x.reason}</p>
              <HrLine hr={x.hr} role={role} />
              {actions("advances", x.id, x.uid, x.hr, <p className="mt-2 text-xs text-slate-500">Approving cuts {formatInr(x.amount)} from next month&rsquo;s salary.</p>)}
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-3 text-sm font-semibold text-navy-900">Recently decided</h2>
      {recentExpenses.length + recentLeaves.length + recentAdvances.length === 0 ? (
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
          {recentAdvances.map((x) => (
            <li key={x.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-navy-900">
                  {x.name}: advance {formatInr(x.amount)}
                </p>
                <p className="text-slate-500">{x.payrollMonth && `cut from ${monthRange(x.payrollMonth).label} salary`}</p>
              </div>
              <StatusChip status={x.status} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
