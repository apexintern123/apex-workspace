"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import type { AttendanceSettings } from "../types";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function SettingsForm({ settings }: { settings: AttendanceSettings }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(form: FormData) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lateAfter: form.get("lateAfter"),
          graceMinutes: Number(form.get("graceMinutes")),
          weeklyOff: form.getAll("weeklyOff").map(Number),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMessage({ ok: false, text: data.error ?? "Could not save. Try again." });
      else {
        setMessage({ ok: true, text: "Saved. New reports use these rules." });
        router.refresh();
      }
    } catch {
      setMessage({ ok: false, text: "Network problem. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
      className={`${card} grid gap-5 p-4 sm:p-6`}
    >
      <label className="text-sm text-slate-600">
        Work starts at (IST)
        <input type="time" name="lateAfter" required defaultValue={settings.lateAfter} className={`${input} mt-1`} />
        <span className="mt-1 block text-xs text-slate-400">Used only to mark people late. Working hours stay flexible.</span>
      </label>

      <label className="text-sm text-slate-600">
        Grace period (minutes)
        <input type="number" name="graceMinutes" required min={0} max={180} step={1} inputMode="numeric" defaultValue={settings.graceMinutes} className={`${input} mt-1`} />
        <span className="mt-1 block text-xs text-slate-400">Someone arriving within this time after the start is still on time.</span>
      </label>

      <fieldset>
        <legend className="text-sm text-slate-600">Weekly off days</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DAYS.map((d, i) => (
            <label key={d} className="flex min-h-11 items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm text-navy-900">
              <input type="checkbox" name="weeklyOff" value={i} defaultChecked={settings.weeklyOff.includes(i)} className="h-5 w-5" />
              {d}
            </label>
          ))}
        </div>
        <span className="mt-1 block text-xs text-slate-400">Nobody is marked absent on these days.</span>
      </fieldset>

      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={busy} className={btn.primary}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Save settings
      </button>
    </form>
  );
}
