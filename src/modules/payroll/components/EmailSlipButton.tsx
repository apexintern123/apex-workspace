"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { btn } from "@/components/ui/styles";
import { formatDateKey } from "@/lib/time";

/** Emails the slip PDF to the employee. With a uid: one person. Without: everyone not yet emailed. */
export function EmailSlipButton({ month, uid, emailedAt, label }: { month: string; uid?: string; emailedAt?: string | null; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function send() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/payroll/${month}/email`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(uid ? { uid } : {}) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ ok: false, text: d.error ?? "Could not send. Try again." });
      else if (d.failed) setMsg({ ok: false, text: `${d.sent} sent, ${d.failed} failed. Try again for the rest.` });
      else {
        setMsg({ ok: true, text: uid ? "Slip emailed." : d.sent === 0 ? "Everyone has already been emailed." : `Emailed ${d.sent} ${d.sent === 1 ? "slip" : "slips"}.` });
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "Network problem. Try again." });
    } finally {
      setBusy(false);
    }
  }
  const text = label ?? (emailedAt ? `Email again (sent ${formatDateKey(emailedAt.slice(0, 10))})` : "Email slip to employee");
  return (
    <div className={uid ? "mt-1" : ""}>
      <button type="button" onClick={send} disabled={busy} className={uid ? "inline-flex min-h-11 items-center gap-1 text-xs font-medium text-brand-700 underline" : `${btn.ghost} w-full sm:w-auto`}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Mail className="h-3.5 w-3.5" aria-hidden />} {text}
      </button>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-xs ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
