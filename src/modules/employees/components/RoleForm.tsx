"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import { ROLE_LABEL, type Role } from "@/types";

export function RoleForm({ uid, role, isSelf }: { uid: string; role: Role; isSelf: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState<Role>(role);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/employees/${uid}/role`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ ok: false, text: data.error ?? "Could not change the role. Try again." });
      } else {
        setMessage({ ok: true, text: `Role changed to ${ROLE_LABEL[value]}.` });
        router.refresh();
      }
    } catch {
      setMessage({ ok: false, text: "Network problem. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${card} mb-6 p-4`}>
      <h2 className="text-sm font-semibold text-navy-900">Role</h2>
      {isSelf ? (
        <p className="mt-1 text-sm text-slate-500">You can&rsquo;t change your own role. Ask another administrator.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-slate-500">Applies the next time they open a page.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
            <select value={value} onChange={(e) => setValue(e.target.value as Role)} className={input} aria-label="Role">
              <option value="worker">Employee</option>
              <option value="hr">HR</option>
              <option value="admin">Administrator</option>
            </select>
            <button type="button" onClick={save} disabled={busy || value === role} className={btn.primary}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              Change role
            </button>
          </div>
          {message && (
            <p role={message.ok ? "status" : "alert"} className={`mt-2 text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
              {message.text}
            </p>
          )}
        </>
      )}
    </div>
  );
}
