"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Trash2, UserCheck, UserX, X } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { OrgFields } from "@/components/ui/OrgFields";
import { DEPARTMENTS } from "@/lib/org";
import { formatIst } from "@/lib/time";
import type { EmployeeRow, PendingRow } from "../types";

type Props = { pending: PendingRow[]; employees: EmployeeRow[]; currentUid: string; canManage?: boolean; canApprove?: boolean };
type Confirm = { uid: string; kind: "reject" | "disable" | "delete" } | null;

export function EmployeesManager({ pending, employees, currentUid, canManage = true, canApprove = true }: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"pending" | "employees">(canApprove && pending.length > 0 ? "pending" : "employees");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [deptFilter, setDeptFilter] = useState("");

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

  async function reject(uid: string, block = false) {
    if (await call(uid, `/api/admin/requests/${uid}/reject`, { block })) setConfirm(null);
  }

  async function setStatus(uid: string, status: "active" | "inactive") {
    if (await call(uid, `/api/admin/employees/${uid}/status`, { status })) setConfirm(null);
  }

  async function remove(uid: string) {
    if (await call(uid, `/api/admin/employees/${uid}/delete`, { confirm: typed })) {
      setConfirm(null);
      setTyped("");
    }
  }

  async function approve(uid: string, form: FormData) {
    const ok = await call(uid, `/api/admin/requests/${uid}/approve`, {
      role: form.get("role"),
      department: form.get("department") ?? "",
      designation: form.get("designation") ?? "",
    });
    if (ok) setApproving(null);
  }

  const needle = q.trim().toLowerCase();
  const shown = employees.filter(
    (e) =>
      (!deptFilter || (deptFilter === "none" ? !e.department : e.department === deptFilter)) &&
      (!needle || [e.name, e.email, e.employeeId, e.designation, e.department].some((s) => s.toLowerCase().includes(needle))),
  );

  const tabClass = (active: boolean) =>
    `flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-sm font-medium sm:flex-none ${
      active ? "bg-brand-600 text-white" : "bg-white text-slate-600 border border-slate-200"
    }`;

  return (
    <div>
      <div className="mb-4 flex gap-2" role="tablist">
        {canApprove && (
          <button role="tab" aria-selected={tab === "pending"} className={tabClass(tab === "pending")} onClick={() => setTab("pending")}>
            Pending ({pending.length})
          </button>
        )}
        <button role="tab" aria-selected={tab === "employees"} className={tabClass(tab === "employees")} onClick={() => setTab("employees")}>
          People ({employees.length})
        </button>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {tab === "pending" && (
        <ul className={`${card} divide-y divide-slate-200`}>
          {pending.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">No one is waiting for approval.</li>}
          {pending.map((p) => (
            <li key={p.uid} className="px-4 py-4">
              <p className="truncate text-sm font-medium text-navy-900">{p.name}</p>
              <p className="truncate text-sm text-slate-500">{p.email}</p>
              {p.requestedAt && <p className="text-xs text-slate-400">Requested {formatIst(new Date(p.requestedAt))}</p>}
              <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs">
                <span className={p.onboarding === "submitted" ? "font-medium text-emerald-700" : "text-amber-700"}>
                  {p.onboarding === "submitted" ? "Ready for review" : p.onboarding === "changes_requested" ? "Sent back, waiting for them" : "Still filling in the onboarding form"}
                </span>
                <Link href={`/admin/onboarding/${p.uid}`} className="font-medium text-brand-700 underline">
                  Review details
                </Link>
              </p>

              {confirm?.uid === p.uid && confirm.kind === "reject" ? (
                <div className="mt-3">
                  <p className="mb-2 text-sm text-slate-600">Reject this request? It will be removed from the list.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => reject(p.uid)} disabled={busy === p.uid} className={btn.danger}>
                      {busy === p.uid && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                      Reject
                    </button>
                    <button onClick={() => setConfirm(null)} className={btn.ghost}>
                      Cancel
                    </button>
                  </div>
                  {canManage && (
                    <button
                      onClick={() => reject(p.uid, true)}
                      disabled={busy === p.uid}
                      className={`${btn.ghost} mt-2 w-full`}
                    >
                      Reject and block this email
                    </button>
                  )}
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setApproving(p.uid);
                      setConfirm(null);
                      setError(null);
                    }}
                    disabled={p.onboarding !== "submitted"}
                    title={p.onboarding !== "submitted" ? "They haven't sent everything yet" : undefined}
                    className={btn.primary}
                  >
                    <Check className="h-4 w-4" aria-hidden /> Approve
                  </button>
                  <button
                    onClick={() => {
                      setConfirm({ uid: p.uid, kind: "reject" });
                      setApproving(null);
                    }}
                    className={btn.ghost}
                  >
                    <X className="h-4 w-4" aria-hidden /> Reject
                  </button>
                </div>
              )}

              {approving === p.uid && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    approve(p.uid, new FormData(e.currentTarget));
                  }}
                  className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2"
                >
                  <label className="text-sm text-slate-600">
                    Role
                    <select name="role" defaultValue="worker" className={`${input} mt-1`}>
                      <option value="worker">Employee</option>
                      {canManage && <option value="hr">HR</option>}
                      {canManage && <option value="admin">Administrator</option>}
                    </select>
                  </label>
                  <OrgFields />
                  <div className="text-sm text-slate-600">
                    Employee ID
                    <p className="mt-1 flex min-h-11 items-center rounded-lg border border-dashed border-slate-300 px-3 text-slate-500">
                      Assigned automatically
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:col-span-2">
                    <button type="submit" disabled={busy === p.uid} className={btn.primary}>
                      {busy === p.uid && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                      Approve
                    </button>
                    <button type="button" onClick={() => setApproving(null)} className={btn.ghost}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === "employees" && employees.length > 5 && (
        <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, ID or designation" aria-label="Search people" className={input} />
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} aria-label="Filter by department" className={input}>
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
            <option value="none">Not set</option>
          </select>
        </div>
      )}

      {tab === "employees" && (
        <ul className={`${card} divide-y divide-slate-200`}>
          {employees.length > 0 && shown.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-500">No one matches.</li>}
          {employees.length === 0 && (
            <li className="px-4 py-8 text-center text-sm text-slate-500">
              {canManage ? "No employees yet. Approve a pending request to add one." : "No employees yet."}
            </li>
          )}
          {shown.map((e) => {
            const active = e.employmentStatus === "active";
            const isMe = e.uid === currentUid;
            return (
              <li key={e.uid} className="px-4 py-4">
                <Link href={`/admin/employees/${e.uid}`} className="block">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-navy-900">
                    <span className="truncate">{e.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {active ? "Active" : "Disabled"}
                    </span>
                    {e.role === "admin" && <span className="rounded-full bg-navy-900 px-2 py-0.5 text-xs font-medium text-white">Admin</span>}
                    {e.role === "hr" && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-700">HR</span>}
                  </p>
                  <p className="truncate text-sm text-slate-500">{e.email}</p>
                  <p className="text-xs text-slate-400">
                    {e.employeeId}
                    {(e.designation || e.department) && ` · ${[e.designation, e.department].filter(Boolean).join(", ")}`}
                  </p>
                </Link>

                {canManage && (
                <div className="mt-3">
                  {isMe ? (
                    <p className="text-xs text-slate-400">This is you</p>
                  ) : confirm?.uid === e.uid && confirm.kind === "disable" ? (
                    <div>
                      <p className="mb-2 text-sm text-slate-600">Disable access? They are signed out straight away. Nothing is deleted, and you can enable them again.</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => setStatus(e.uid, "inactive")} disabled={busy === e.uid} className={btn.danger}>
                          {busy === e.uid && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                          Disable
                        </button>
                        <button onClick={() => setConfirm(null)} className={btn.ghost}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : confirm?.uid === e.uid && confirm.kind === "delete" ? (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                      <p className="text-sm font-medium text-red-900">Delete {e.name} permanently?</p>
                      <p className="mt-1 text-sm text-red-800">
                        This removes their profile, sign-in, documents and all their attendance, leave, expense and advance records. It cannot be undone. Closed payroll months are kept. To only stop their access, use Disable instead.
                      </p>
                      <label className="mt-2 block text-sm text-red-900">
                        Type DELETE to confirm
                        <input value={typed} onChange={(ev) => setTyped(ev.target.value)} autoCapitalize="characters" className={`${input} mt-1`} />
                      </label>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button onClick={() => remove(e.uid)} disabled={busy === e.uid || typed !== "DELETE"} className={btn.danger}>
                          {busy === e.uid && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                          Delete forever
                        </button>
                        <button
                          onClick={() => {
                            setConfirm(null);
                            setTyped("");
                          }}
                          className={btn.ghost}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      {active ? (
                        <button
                          onClick={() => {
                            setConfirm({ uid: e.uid, kind: "disable" });
                            setError(null);
                          }}
                          className={`${btn.ghost} w-full sm:w-auto`}
                        >
                          <UserX className="h-4 w-4" aria-hidden /> Disable
                        </button>
                      ) : (
                        <button onClick={() => setStatus(e.uid, "active")} disabled={busy === e.uid} className={`${btn.primary} w-full sm:w-auto`}>
                          {busy === e.uid ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <UserCheck className="h-4 w-4" aria-hidden />}
                          Enable
                        </button>
                      )}
                      {e.role !== "admin" && (
                        <button
                          onClick={() => {
                            setConfirm({ uid: e.uid, kind: "delete" });
                            setTyped("");
                            setError(null);
                          }}
                          className={`${btn.ghost} w-full border-red-200 text-red-700 hover:bg-red-50 sm:w-auto`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden /> Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
