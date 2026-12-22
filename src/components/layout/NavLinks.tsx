"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Clock, LayoutDashboard, Settings, User, Users, Wallet, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  employees: Users,
  attendance: Clock,
  reports: BarChart3,
  payroll: Wallet,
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
                active ? "bg-brand-600 text-white" : "text-mist hover:bg-white/10 hover:text-white"
              }`
            : `flex min-h-14 flex-col items-center justify-center gap-1 border-t-2 text-[11px] font-medium ${
                active ? "border-accent-500 text-white" : "border-transparent text-mist"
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
