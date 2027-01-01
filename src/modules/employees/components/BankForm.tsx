"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";

type Bank = { hasBank: string; bankName: string; bankAccount: string; ifsc: string; noBankReason: string };

/** Admin only. Lets an administrator update the bank details, e.g. once someone who had no account opens one. */
export function BankForm({ uid, bank }: { uid: string; bank: Bank }) {
  const router = useRouter();
  const [has, setHas] = useState(bank.hasBank === "no" ? "no" : "yes");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(f: FormData) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/employees/${uid}/bank`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hasBank: has,
          bankName: String(f.get("bankName") ?? ""),
          bankAccount: String(f.get("bankAccount") ?? ""),
          ifsc: String(f.get("ifsc") ?? "").toUpperCase(),
          noBankReason: String(f.get("noBankReason") ?? ""),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMessage({ ok: false, text: data.error ?? "Could not save. Try again." });
      else {
        setMessage({ ok: true, text: "Bank details saved." });
        router.refresh();
      }
    } catch {
      setMessage({ ok: false, text: "Network problem. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="mb-6">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-navy-900">Bank details {bank.hasBank === "no" && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">No account yet</span>}</summary>
      <form
        key={`${bank.hasBank}-${bank.bankAccount}`}
        onSubmit={(e) => {
          e.preventDefault();
          void save(new FormData(e.currentTarget));
        }}
        className={`${card} mt-2 grid gap-3 p-4 sm:grid-cols-2`}
      >
        <label className="text-sm text-slate-600 sm:col-span-2">
          Do they have a bank account?
          <select value={has} onChange={(e) => setHas(e.target.value)} className={`${input} mt-1`}>
            <option value="yes">Yes</option>
            <option value="no">No, not yet</option>
          </select>
        </label>
        {has === "yes" ? (
          <>
            <label className="text-sm text-slate-600">
              Bank name
              <input name="bankName" required defaultValue={bank.bankName} className={`${input} mt-1`} />
            </label>
            <label className="text-sm text-slate-600">
              Account number
              <input name="bankAccount" required inputMode="numeric" defaultValue={bank.bankAccount} className={`${input} mt-1`} />
            </label>
            <label className="text-sm text-slate-600">
              IFSC code
              <input name="ifsc" required autoCapitalize="characters" defaultValue={bank.ifsc} className={`${input} mt-1`} />
            </label>
          </>
        ) : (
          <label className="text-sm text-slate-600 sm:col-span-2">
            Reason (paid by cash or UPI until then)
            <textarea name="noBankReason" required minLength={10} maxLength={300} rows={3} defaultValue={bank.noBankReason} className={`${input} mt-1 py-2`} />
          </label>
        )}
        {message && (
          <p role={message.ok ? "status" : "alert"} className={`text-sm sm:col-span-2 ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
            {message.text}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${btn.primary} sm:col-span-2`}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Save bank details
        </button>
      </form>
    </details>
  );
}
