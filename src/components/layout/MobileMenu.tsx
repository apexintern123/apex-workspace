"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import type { NavGroup } from "@/lib/nav";
import { NavLinks, type Badges } from "./NavLinks";
import { SignOutButton } from "./SignOutButton";

type Props = {
  groups: NavGroup[];
  badges: Badges;
  user: { name: string; email: string };
  productName: string;
  roleLabel: string;
};

/** Phone only: the ☰ button and the slide-out menu that holds every page. */
export function MobileMenu({ groups, badges, user, productName, roleLabel }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close after moving to another page.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={badges.total > 0 ? `Open menu, ${badges.total} waiting` : "Open menu"}
        aria-expanded={open}
        className="relative -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white hover:bg-white/10"
      >
        <Menu className="h-6 w-6" aria-hidden />
        {badges.total > 0 && (
          <span className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-[11px] font-semibold leading-5 text-white ring-2 ring-navy-900">
            {badges.total > 9 ? "9+" : badges.total}
          </span>
        )}
      </button>

      <div className={`fixed inset-0 z-40 lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-black/50 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`} />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={`absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col bg-navy-900 pt-[env(safe-area-inset-top)] shadow-xl transition-transform duration-200 ${
            open ? "translate-x-0" : "-translate-x-full invisible"
          }`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Image src="/icon.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                <p className="truncate text-xs text-mist">
                  {productName} · {roleLabel}
                </p>
              </div>
            </div>
            <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-mist hover:bg-white/10 hover:text-white">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
            {groups.map((g, i) => (
              <div key={g.heading ?? i}>
                {g.heading && <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-mist/70">{g.heading}</p>}
                <NavLinks items={g.items} variant="side" badges={badges} onNavigate={() => setOpen(false)} />
              </div>
            ))}
          </div>

          <div className="border-t border-white/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <p className="truncate px-3 pb-1 text-xs text-mist">{user.email}</p>
            <SignOutButton onDark className="min-h-11 w-full" />
          </div>
        </aside>
      </div>
    </>
  );
}
