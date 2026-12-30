"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { useDialog } from "@/components/ui/useDialog";

export function DeleteOfferButton({ id, name, issued }: { id: string; name: string; issued: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { ask, dialog } = useDialog();
  return (
    <>
    {dialog}
    <button
      type="button"
      disabled={busy}
      aria-label={`Delete offer letter for ${name}`}
      onClick={async () => {
        const ok = await ask({ title: issued ? "Delete the issued letter?" : "Delete this draft?", message: issued ? `The offer letter for ${name} will be deleted. This cannot be undone.` : `The draft for ${name} will be deleted.`, confirmLabel: "Delete", danger: true });
        if (!ok) return;
        setBusy(true);
        const res = await fetch(`/api/admin/offers/${id}`, { method: "DELETE" }).catch(() => null);
        setBusy(false);
        if (!res || !res.ok) alert((await res?.json().catch(() => ({})))?.error ?? "Could not delete. Try again.");
        else router.refresh();
      }}
      className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Trash2 className="h-4 w-4" aria-hidden />}
    </button>
    </>
  );
}
