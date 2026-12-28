"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { btn } from "@/components/ui/styles";

export function ClearButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/admin/system/clear", { method: "POST" }).catch(() => null);
        setBusy(false);
        router.refresh();
      }}
      className={`${btn.ghost} mb-4 w-full sm:w-auto`}
    >
      Mark all as seen
    </button>
  );
}
