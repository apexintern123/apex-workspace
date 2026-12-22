"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card } from "@/components/ui/styles";

export function FlexibleForm({ uid, flexible }: { uid: string; flexible: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/employees/${uid}/flexible`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flexible: !flexible }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error ?? "Could not save. Try again.");
      else router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${card} mb-6 p-4`}>
      <h2 className="text-sm font-semibold text-navy-900">Flexible hours: {flexible ? "On" : "Off"}</h2>
      <p className="mt-1 text-sm text-slate-500">
        {flexible
          ? "Never marked late or absent. Their hours still count in reports."
          : "Turn on for someone who works whenever they are free, so late and absent marks do not apply."}
      </p>
      <button type="button" onClick={toggle} disabled={busy} className={`${flexible ? btn.ghost : btn.primary} mt-3 w-full sm:w-auto`}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {flexible ? "Turn off" : "Turn on"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
