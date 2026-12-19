import { AppShell } from "@/components/layout/AppShell";
import type { NavItem } from "@/components/layout/NavLinks";
import { requirePage } from "@/lib/auth/guards";

const ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "attendance", exact: true },
  { href: "/dashboard/history", label: "History", icon: "reports" },
  { href: "/dashboard/profile", label: "Profile", icon: "profile" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage("worker");
  return (
    <AppShell items={ITEMS} user={user} roleLabel="Employee">
      {children}
    </AppShell>
  );
}
