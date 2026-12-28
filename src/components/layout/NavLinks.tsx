"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  CalendarDays,
  CalendarOff,
  ClipboardCheck,
  Clock,
  FileText,
  History,
  Inbox,
  LayoutDashboard,
  Receipt,
  Settings,
  ShieldAlert,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  employees: Users,
  attendance: Clock,
  reports: BarChart3,
  payroll: Wallet,
  expenses: Receipt,
  leave: CalendarOff,
  holidays: CalendarDays,
  requests: Inbox,
  approvals: ClipboardCheck,
  history: History,
  bell: Bell,
  settings: Settings,
  system: ShieldAlert,
  offers: FileText,
  profile: User,
};

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };
export type Badges = { total: number; byHref: Record<string, number> };

const label = (n: number) => (n > 9 ? "9+" : String(n));

export function NavLinks({
  items,
  variant,
  badges,
  onNavigate,
}: {
  items: NavItem[];
  variant: "side" | "bottom";
  badges?: Badges;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className={variant === "side" ? "flex flex-col gap-1" : "grid grid-flow-col auto-cols-fr"}>
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        const count = badges?.byHref[item.href] ?? 0;
        const classes =
          variant === "side"
            ? `flex min-h-11 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active ? "bg-brand-600 text-white" : "text-mist hover:bg-white/10 hover:text-white"
              }`
            : `relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 border-t-2 text-[11px] font-medium ${
                active ? "border-accent-500 text-white" : "border-transparent text-mist"
              }`;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={classes}
          >
            <Icon className={variant === "side" ? "h-4 w-4" : "h-5 w-5"} strokeWidth={active ? 2.5 : 2} aria-hidden />
            <span className="max-w-full truncate px-0.5">{item.label}</span>
            {count > 0 &&
              (variant === "side" ? (
                <span className="ml-auto min-w-5 rounded-full bg-red-600 px-1.5 text-center text-[11px] font-semibold leading-5 text-white">
                  {label(count)}
                  <span className="sr-only"> waiting</span>
                </span>
              ) : (
                <span className="absolute right-[calc(50%-22px)] top-1.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-semibold leading-4 text-white">
                  {label(count)}
                  <span className="sr-only"> waiting</span>
                </span>
              ))}
          </Link>
        );
      })}
    </nav>
  );
}
