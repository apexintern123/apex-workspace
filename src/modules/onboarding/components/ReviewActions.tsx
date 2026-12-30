"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { OrgFields } from "@/components/ui/OrgFields";

export function ReviewActions({ uid, canManage, defaultDepartment = "", defaultDesignation = "" }: { uid: string; canManage: boolean; defaultDepartment?: string; defaultDesignation?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"approve" | "changes" | "reject" | null>(null);

  async function call(url: string, body: unknown, after: () => void) {
    setBusy(url);
    setError("");
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Something went wrong. Try again.");
      else after();
    } catch {
      setError("Network problem. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className={`${card} p-4`}>
      <h2 className="text-sm font-semibold text-navy-900">Decision</h2>
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <button onClick={() => setMode("approve")} className={btn.primary}>
          Approve
        </button>
        <button onClick={() => setMode("changes")} className={btn.ghost}>
          Send back to fix
        </button>
        <button onClick={() => setMode("reject")} className={btn.ghost}>
          Reject
        </button>
      </div>

      {mode === "approve" && (
        <form
          className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const role = String(f.get("role"));
            void call(`/api/admin/requests/${uid}/approve`, { role, department: String(f.get("department") ?? ""), designation: String(f.get("designation") ?? "") }, () => router.push("/admin/employees"));
          }}
        >
          <label className="text-sm text-slate-600">
            Role
            <select name="role" defaultValue="worker" className={`${input} mt-1`}>
              <option value="worker">Employee</option>
              {canManage && <option value="hr">HR</option>}
              {canManage && <option value="admin">Administrator</option>}
            </select>
          </label>
          <OrgFields department={defaultDepartment} designation={defaultDesignation} />
          {defaultDepartment && <p className="-mt-1 text-xs text-slate-500">Filled in from their offer letter. Change it if needed.</p>}
          <p className="text-xs text-slate-500">They get access to the portal as soon as you approve. Their Employee ID is assigned automatically.</p>
          <button type="submit" disabled={busy !== null} className={btn.primary}>
            {busy?.includes("approve") && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Confirm approval
          </button>
        </form>
      )}

      {mode === "changes" && (
        <form
          className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const note = String(new FormData(e.currentTarget).get("note"));
            void call(`/api/admin/onboarding/${uid}/changes`, { note }, () => router.refresh());
          }}
        >
          <label className="text-sm text-slate-600">
            What should they fix?
            <textarea name="note" required minLength={3} maxLength={300} rows={3} placeholder="e.g. Aadhaar photo is blurry, please upload again" className={`${input} mt-1 py-2`} />
          </label>
          <button type="submit" disabled={busy !== null} className={btn.primary}>
            {busy?.includes("changes") && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Send back
          </button>
        </form>
      )}

      {mode === "reject" && (
        <div className="mt-4 grid gap-2 rounded-lg bg-slate-50 p-4">
          <p className="text-sm text-slate-600">Reject this sign-in? Their details and documents are deleted.</p>
          <button disabled={busy !== null} onClick={() => void call(`/api/admin/requests/${uid}/reject`, { block: false }, () => router.push("/admin/employees"))} className={btn.danger}>
            {busy?.includes("reject") && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Reject and delete
          </button>
        </div>
      )}
    </section>
  );
}
