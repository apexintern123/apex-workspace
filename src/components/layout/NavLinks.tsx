"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Clock, LayoutDashboard, Settings, User, Users, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  employees: Users,
  attendance: Clock,
  reports: BarChart3,
  settings: Settings,
  profile: User,
};

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

export function NavLinks({ items, variant }: { items: NavItem[]; variant: "side" | "bottom" }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className={variant === "side" ? "flex flex-col gap-1" : "grid grid-flow-col auto-cols-fr"}
    >
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const classes =
          variant === "side"
            ? `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-navy-900"
              }`
            : `flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? "text-brand-600" : "text-slate-500"
              }`;
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={classes}>
            <Icon className={variant === "side" ? "h-4 w-4" : "h-5 w-5"} strokeWidth={active ? 2.5 : 2} aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
