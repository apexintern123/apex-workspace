"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { StatusChip } from "@/components/ui/StatusChip";
import { formatDateKey } from "@/lib/time";
import type { LeaveRow } from "../types";

type Msg = { ok: boolean; text: string } | null;

export function LeaveSection({ today, items }: { today: string; items: LeaveRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);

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
    const ok = await call("/api/leaves", { from, to, reason: f.get("reason") }, "new", "Sent for approval.");
    if (ok) form.reset();
  }

  return (
    <>
      <form onSubmit={submit} className={`${card} mb-6 grid gap-3 p-4 sm:grid-cols-2`}>
        <h2 className="text-sm font-semibold text-navy-900 sm:col-span-2">Ask for leave</h2>
        <label className="text-sm text-slate-600">
          From
          <input
            type="date"
            required
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (to < e.target.value) setTo(e.target.value);
            }}
            className={`${input} mt-1`}
          />
        </label>
        <label className="text-sm text-slate-600">
          To (last day)
          <input type="date" required value={to} min={from} onChange={(e) => setTo(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm text-slate-600 sm:col-span-2">
          Reason
          <textarea name="reason" required minLength={3} maxLength={300} rows={3} className={`${input} mt-1 py-2`} placeholder="e.g. Family function" />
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

      <h2 className="mb-3 text-sm font-semibold text-navy-900">My leave requests</h2>
      {items.length === 0 ? (
        <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No requests yet.</p>
      ) : (
        <ul className={`${card} divide-y divide-slate-200`}>
          {items.map((x) => (
            <li key={x.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-navy-900">
                    {x.from === x.to ? formatDateKey(x.from) : `${formatDateKey(x.from)} to ${formatDateKey(x.to)}`}
                  </p>
                  <p className="text-sm text-slate-500">
                    {x.days} {x.days === 1 ? "day" : "days"}
                    {x.status === "approved" && x.paid !== null && (x.paid ? " · Paid leave" : " · Unpaid leave")}
                  </p>
                </div>
                <StatusChip status={x.status} />
              </div>
              <p className="mt-1 break-words text-sm text-slate-700">{x.reason}</p>
              {x.status === "rejected" && x.decisionNote && <p className="mt-1 text-xs text-red-700">Reason: {x.decisionNote}</p>}
              {x.status === "pending" && (
                <button
                  type="button"
                  disabled={busy === x.id}
                  onClick={() => call(`/api/leaves/${x.id}/withdraw`, {}, x.id, "Request withdrawn.")}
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
