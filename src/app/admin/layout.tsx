import { AppShell } from "@/components/layout/AppShell";
import type { NavItem } from "@/components/layout/NavLinks";
import { requireStaffPage } from "@/lib/auth/guards";
import { ROLE_LABEL } from "@/types";

const ADMIN_ITEMS: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "overview", exact: true },
  { href: "/admin/employees", label: "Employees", icon: "employees" },
  { href: "/admin/attendance", label: "Attendance", icon: "attendance" },
  { href: "/admin/reports", label: "Reports", icon: "reports" },
  { href: "/admin/payroll", label: "Payroll", icon: "payroll" },
  { href: "/admin/requests", label: "Requests", icon: "requests", desktopOnly: true },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];
// Administrator-only areas: HR does not get them.
const ADMIN_ONLY = ["/admin/settings", "/admin/requests"];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaffPage();
  // HR monitors employees and clocks in herself: no settings, and a Clock in item instead.
  const items: NavItem[] =
    user.role === "admin"
      ? ADMIN_ITEMS
      : [...ADMIN_ITEMS.filter((i) => !ADMIN_ONLY.includes(i.href)), { href: "/dashboard", label: "Clock in", icon: "attendance" }];
  return (
    <AppShell items={items} user={user} roleLabel={ROLE_LABEL[user.role]}>
      {children}
    </AppShell>
  );
}
