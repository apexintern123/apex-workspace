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

export function NavLinks({ items, variant }: { items: NavItem[]; variant: "side" | "top" }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className={variant === "side" ? "flex flex-col gap-1" : "flex gap-1 overflow-x-auto px-3 pb-2"}
    >
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={[
              "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-navy-900",
            ].join(" ")}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
