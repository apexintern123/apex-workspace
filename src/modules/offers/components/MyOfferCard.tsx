"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2 } from "lucide-react";
import { btn, card } from "@/components/ui/styles";
import { SignaturePad } from "@/components/ui/SignaturePad";
import { formatIst } from "@/lib/time";

/** The person's own offer letter on their Profile: download it, and sign it if it is still waiting. */
export function MyOfferCard({ refNo, signed, signedAt }: { refNo: string; signed: boolean; signedAt: string | null }) {
  const router = useRouter();
  const [sig, setSig] = useState<string | null>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sign() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/offers/mine/sign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ signature: sig }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setError(d.error ?? "Could not sign. Try again.");
      else router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="offer" className={`${card} mb-6 p-4`}>
      <h2 className="text-sm font-semibold text-navy-900">Your offer letter ({refNo})</h2>
      <a href="/api/offers/mine" target="_blank" rel="noreferrer" className={`${btn.ghost} mt-3 w-full sm:w-auto`}>
        <Download className="h-4 w-4" aria-hidden /> Open offer letter (PDF)
      </a>
      {signed ? (
        <p className="mt-3 text-sm text-emerald-700">You signed this letter{signedAt ? ` on ${formatIst(new Date(signedAt))}` : ""}.</p>
      ) : (
        <div className="mt-4">
          <p className="mb-3 text-sm text-slate-600">Please read the letter, then sign below to accept it.</p>
          <SignaturePad onChange={setSig} label="Sign here with your finger" />
          <label className="mt-3 flex items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5" />
            <span>I have read the offer letter and I accept it.</span>
          </label>
          {error && (
            <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}
          <button type="button" onClick={sign} disabled={!sig || !agree || busy} className={`${btn.primary} mt-4 w-full sm:w-auto`}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Sign and accept
          </button>
        </div>
      )}
    </section>
  );
}
