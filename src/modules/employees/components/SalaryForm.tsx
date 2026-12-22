"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";

export function SalaryForm({ uid, monthlySalary }: { uid: string; monthlySalary: number | null }) {
  const router = useRouter();
  const [value, setValue] = useState(monthlySalary === null ? "" : String(monthlySalary));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    const trimmed = value.trim();
    const amount = trimmed === "" ? null : Number(trimmed);
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) {
      setMessage({ ok: false, text: "Enter a valid amount." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/employees/${uid}/salary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthlySalary: amount }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMessage({ ok: false, text: data.error ?? "Could not save. Try again." });
      else {
        setMessage({ ok: true, text: "Salary saved." });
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
      <h2 className="text-sm font-semibold text-navy-900">Monthly salary</h2>
      <p className="mt-1 text-sm text-slate-500">Only administrators can see or change this. Used on the Payroll page.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          placeholder="e.g. 25000"
          aria-label="Monthly salary in rupees"
          className={input}
        />
        <button type="button" onClick={save} disabled={busy} className={btn.primary}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Save salary
        </button>
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`mt-2 text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
