import { AppShell } from "@/components/layout/AppShell";
import type { NavItem } from "@/components/layout/NavLinks";
import { requirePage } from "@/lib/auth/guards";

const ITEMS: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "overview", exact: true },
  { href: "/admin/employees", label: "Employees", icon: "employees" },
  { href: "/admin/attendance", label: "Attendance", icon: "attendance" },
  { href: "/admin/reports", label: "Reports", icon: "reports" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage("admin");
  return (
    <AppShell items={ITEMS} user={user} roleLabel="Administrator">
      {children}
    </AppShell>
  );
}
