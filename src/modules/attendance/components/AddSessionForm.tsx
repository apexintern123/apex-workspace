"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";

export function AddSessionForm({ uid }: { uid: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(form: FormData) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uid,
          clockIn: form.get("clockIn"),
          clockOut: form.get("clockOut"),
          reason: form.get("reason"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not add the session. Try again.");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${btn.ghost} w-full sm:w-auto`}>
        <Plus className="h-4 w-4" aria-hidden /> Add a missing session
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
      className={`${card} grid gap-3 p-4`}
    >
      <p className="text-sm font-semibold text-navy-900">Add a missing session</p>
      <label className="text-sm text-slate-600">
        Clock in (IST)
        <input type="datetime-local" name="clockIn" required className={`${input} mt-1`} />
      </label>
      <label className="text-sm text-slate-600">
        Clock out (IST)
        <input type="datetime-local" name="clockOut" required className={`${input} mt-1`} />
      </label>
      <label className="text-sm text-slate-600">
        Reason (required)
        <input name="reason" required minLength={5} maxLength={300} placeholder="e.g. Phone was dead, worked 9 to 6" className={`${input} mt-1`} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="submit" disabled={busy} className={btn.primary}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Add session
        </button>
        <button type="button" onClick={() => setOpen(false)} className={btn.ghost}>
          Cancel
        </button>
      </div>
    </form>
  );
}
