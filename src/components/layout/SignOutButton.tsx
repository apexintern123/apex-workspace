"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function SignOutButton({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
        onDark ? "text-mist hover:bg-white/10 hover:text-white" : "text-slate-600 hover:bg-slate-100 hover:text-navy-900"
      } disabled:opacity-50 ${className}`}
    >
      <LogOut className="h-4 w-4" aria-hidden />
      Sign out
    </button>
  );
}
