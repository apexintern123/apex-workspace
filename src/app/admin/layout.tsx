import { AppShell } from "@/components/layout/AppShell";
import type { NavItem } from "@/components/layout/NavLinks";
import { requireStaffPage } from "@/lib/auth/guards";
import { ROLE_LABEL } from "@/types";

const ADMIN_ITEMS: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "overview", exact: true },
  { href: "/admin/employees", label: "Employees", icon: "employees" },
  { href: "/admin/attendance", label: "Attendance", icon: "attendance" },
  { href: "/admin/reports", label: "Reports", icon: "reports" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaffPage();
  // HR monitors employees and clocks in herself: no settings, and a Clock in item instead.
  const items: NavItem[] =
    user.role === "admin"
      ? ADMIN_ITEMS
      : [...ADMIN_ITEMS.filter((i) => i.href !== "/admin/settings"), { href: "/dashboard", label: "Clock in", icon: "attendance" }];
  return (
    <AppShell items={items} user={user} roleLabel={ROLE_LABEL[user.role]}>
      {children}
    </AppShell>
  );
}
