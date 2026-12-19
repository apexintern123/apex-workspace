"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, UserCheck, UserX, X } from "lucide-react";
import { formatIst } from "@/lib/time";
import type { EmployeeRow, PendingRow } from "../types";

type Props = { pending: PendingRow[]; employees: EmployeeRow[]; currentUid: string };
type Confirm = { uid: string; kind: "reject" | "disable" } | null;

const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400";

export function EmployeesManager({ pending, employees, currentUid }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"pending" | "employees">(pending.length > 0 ? "pending" : "employees");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  async function call(key: string, url: string, body: unknown = {}): Promise<boolean> {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Request failed. Try again.");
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

  async function reject(uid: string) {
    if (await call(uid, `/api/admin/requests/${uid}/reject`)) setConfirm(null);
  }

  async function setStatus(uid: string, status: "active" | "inactive") {
    if (await call(uid, `/api/admin/employees/${uid}/status`, { status })) setConfirm(null);
  }

  async function approve(uid: string, form: FormData) {
    const ok = await call(uid, `/api/admin/requests/${uid}/approve`, {
      role: form.get("role"),
      employeeId: form.get("employeeId"),
      designation: form.get("designation"),
      department: form.get("department"),
      phone: form.get("phone") ?? "",
    });
    if (ok) setApproving(null);
  }

  const tabClass = (active: boolean) =>
    `rounded-lg px-3 py-2 text-sm font-medium ${active ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-100"}`;

  return (
    <div>
      <div className="mb-4 flex gap-2" role="tablist">
        <button role="tab" aria-selected={tab === "pending"} className={tabClass(tab === "pending")} onClick={() => setTab("pending")}>
          Pending requests ({pending.length})
        </button>
        <button role="tab" aria-selected={tab === "employees"} className={tabClass(tab === "employees")} onClick={() => setTab("employees")}>
          Employees ({employees.length})
        </button>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {tab === "pending" && (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {pending.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">No one is waiting for approval.</li>}
          {pending.map((p) => (
            <li key={p.uid} className="px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-navy-900">{p.name}</p>
                  <p className="truncate text-sm text-slate-500">{p.email}</p>
                  {p.requestedAt && <p className="text-xs text-slate-400">Requested {formatIst(new Date(p.requestedAt))}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {confirm?.uid === p.uid && confirm.kind === "reject" ? (
                    <>
                      <span className="text-sm text-slate-600">Reject this request?</span>
                      <button onClick={() => reject(p.uid)} disabled={busy === p.uid} className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
                        {busy === p.uid && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                        Confirm
                      </button>
                      <button onClick={() => setConfirm(null)} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => { setApproving(p.uid); setConfirm(null); setError(null); }} className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-3 py-2 text-sm font-medium text-white">
                        <Check className="h-4 w-4" aria-hidden /> Approve
                      </button>
                      <button onClick={() => { setConfirm({ uid: p.uid, kind: "reject" }); setApproving(null); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                        <X className="h-4 w-4" aria-hidden /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>

              {approving === p.uid && (
                <form
                  onSubmit={(e) => { e.preventDefault(); approve(p.uid, new FormData(e.currentTarget)); }}
                  className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2"
                >
                  <label className="text-sm text-slate-600">
                    Role
                    <select name="role" defaultValue="worker" className={`${field} mt-1`}>
                      <option value="worker">Employee</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </label>
                  <label className="text-sm text-slate-600">
                    Employee ID
                    <input name="employeeId" required placeholder="EMP-001" className={`${field} mt-1`} />
                  </label>
                  <label className="text-sm text-slate-600">
                    Designation
                    <input name="designation" required className={`${field} mt-1`} />
                  </label>
                  <label className="text-sm text-slate-600">
                    Department
                    <input name="department" required className={`${field} mt-1`} />
                  </label>
                  <label className="text-sm text-slate-600 sm:col-span-2">
                    Phone (optional)
                    <input name="phone" inputMode="tel" className={`${field} mt-1`} />
                  </label>
                  <div className="flex gap-2 sm:col-span-2">
                    <button type="submit" disabled={busy === p.uid} className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
                      {busy === p.uid && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                      Approve and create profile
                    </button>
                    <button type="button" onClick={() => setApproving(null)} className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === "employees" && (
        <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {employees.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">No employees yet. Approve a pending request to add one.</li>}
          {employees.map((e) => {
            const active = e.employmentStatus === "active";
            const isMe = e.uid === currentUid;
            return (
              <li key={e.uid} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-navy-900">
                    <span className="truncate">{e.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {active ? "Active" : "Disabled"}
                    </span>
                    {e.role === "admin" && <span className="rounded-full bg-navy-900 px-2 py-0.5 text-xs font-medium text-white">Admin</span>}
                  </p>
                  <p className="truncate text-sm text-slate-500">{e.email}</p>
                  <p className="text-xs text-slate-400">
                    {e.employeeId} · {e.designation} · {e.department}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {isMe ? (
                    <span className="text-xs text-slate-400">This is you</span>
                  ) : active ? (
                    confirm?.uid === e.uid && confirm.kind === "disable" ? (
                      <>
                        <span className="text-sm text-slate-600">Disable access?</span>
                        <button onClick={() => setStatus(e.uid, "inactive")} disabled={busy === e.uid} className="inline-flex items-center gap-1 rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
                          {busy === e.uid && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                          Confirm
                        </button>
                        <button onClick={() => setConfirm(null)} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button onClick={() => { setConfirm({ uid: e.uid, kind: "disable" }); setError(null); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                        <UserX className="h-4 w-4" aria-hidden /> Disable
                      </button>
                    )
                  ) : (
                    <button onClick={() => setStatus(e.uid, "active")} disabled={busy === e.uid} className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
                      {busy === e.uid ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <UserCheck className="h-4 w-4" aria-hidden />}
                      Enable
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
