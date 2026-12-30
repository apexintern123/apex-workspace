"use client";

import { useState } from "react";
import { Loader2, CloudUpload } from "lucide-react";
import { btn } from "@/components/ui/styles";

/** Copies documents to the company Google Drive folder. With a uid: one person. Without: everyone. */
export function DriveBackupButton({ uid, label }: { uid?: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function run() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/drive-backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(uid ? { uid } : {}) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setMsg({ ok: false, text: d.error ?? "Backup failed. Check the System page." });
      else if (d.failed) setMsg({ ok: false, text: `${d.files} files saved, ${d.failed} people failed. See the System page.` });
      else setMsg({ ok: true, text: `Saved ${d.files} files for ${d.people} ${d.people === 1 ? "person" : "people"}.` });
    } catch {
      setMsg({ ok: false, text: "Network problem. Try again." });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mb-6">
      <button type="button" onClick={run} disabled={busy} className={btn.ghost}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CloudUpload className="h-4 w-4" aria-hidden />} {label}
      </button>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`mt-2 text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
