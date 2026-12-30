"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Pencil } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { useDialog } from "@/components/ui/useDialog";
import { dateToIstLocal, formatDuration, formatIstDay, formatIstTime } from "@/lib/time";
import type { AdminSessionRow } from "../types";
import { TaskSummary } from "./TaskSummary";

type Props = { rows: AdminSessionRow[]; showEmployee: boolean };

export function AdminSessionList({ rows, showEmployee }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { askReason, dialog } = useDialog();

  async function waive(row: AdminSessionRow) {
    const reason = await askReason({ title: "Waive the missed clock-out penalty?", reason: { label: "Reason (shown in the audit log)", min: 3 }, confirmLabel: "Waive penalty" });
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/attendance/${row.id}/waive`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Could not waive. Try again.");
      else router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function save(row: AdminSessionRow, form: FormData) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/attendance/${row.id}/edit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clockIn: form.get("clockIn"),
          clockOut: form.get("clockOut") ?? "",
          reason: form.get("reason"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save. Try again.");
        return;
      }
      setEditing(null);
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (rows.length === 0) {
    return <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No attendance records for this selection.</p>;
  }

  return (
    <>
    {dialog}
    <ul className={`${card} divide-y divide-slate-200`}>
      {rows.map((r) => {
        const inAt = new Date(r.clockInAt);
        const open = r.status === "WORKING";
        return (
          <li key={r.id} className="px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {showEmployee && (
                  <Link href={`/admin/employees/${r.uid}`} className="block truncate text-sm font-medium text-navy-900 underline-offset-2 hover:underline">
                    {r.name} <span className="font-normal text-slate-400">· {r.employeeId}</span>
                  </Link>
                )}
                <p className="text-sm font-medium text-navy-900">{formatIstDay(inAt)}</p>
                <p className="text-sm text-slate-500">
                  {formatIstTime(inAt)} to {r.clockOutAt ? formatIstTime(new Date(r.clockOutAt)) : "now"}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {open ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">In progress</span>
                ) : (
                  <p className="text-sm font-semibold text-navy-900">{formatDuration(r.durationSeconds ?? 0)}</p>
                )}
                {r.missed && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">{r.waived ? "Missed, waived" : "Missed clock-out"}</span>}
                {r.edited && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Edited</span>}
              </div>
            </div>

            <TaskSummary row={r} />

            {editing === r.id ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save(r, new FormData(e.currentTarget));
                }}
                className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4"
              >
                <label className="text-sm text-slate-600">
                  Clock in (IST)
                  <input type="datetime-local" name="clockIn" required defaultValue={dateToIstLocal(inAt)} className={`${input} mt-1`} />
                </label>
                <label className="text-sm text-slate-600">
                  Clock out (IST){open ? " (leave empty to keep the session open)" : ""}
                  <input
                    type="datetime-local"
                    name="clockOut"
                    required={!open}
                    defaultValue={r.clockOutAt ? dateToIstLocal(new Date(r.clockOutAt)) : ""}
                    className={`${input} mt-1`}
                  />
                </label>
                <label className="text-sm text-slate-600">
                  Reason for the change (required)
                  <input name="reason" required minLength={5} maxLength={300} placeholder="e.g. Forgot to clock out" className={`${input} mt-1`} />
                </label>
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button type="submit" disabled={busy} className={btn.primary}>
                    {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                    Save change
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className={btn.ghost}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditing(r.id);
                  setError(null);
                }}
                className={`${btn.ghost} mt-3 w-full sm:w-auto`}
              >
                <Pencil className="h-4 w-4" aria-hidden /> Correct this record
              </button>
            )}
            {editing !== r.id && r.missed && !r.waived && (
              <button type="button" disabled={busy} onClick={() => waive(r)} className={`${btn.ghost} mt-2 w-full sm:ml-2 sm:w-auto`}>
                Waive penalty
              </button>
            )}
          </li>
        );
      })}
    </ul>
    </>
  );
}
