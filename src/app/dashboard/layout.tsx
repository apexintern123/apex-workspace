import { AppShell } from "@/components/layout/AppShell";
import type { NavItem } from "@/components/layout/NavLinks";
import { requireEmployeePage } from "@/lib/auth/guards";
import { ROLE_LABEL } from "@/types";

const ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "attendance", exact: true },
  { href: "/dashboard/history", label: "History", icon: "reports" },
  { href: "/dashboard/expenses", label: "Expenses", icon: "expenses" },
  { href: "/dashboard/leave", label: "Leave", icon: "leave" },
  { href: "/dashboard/profile", label: "Profile", icon: "profile" },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireEmployeePage();
  // HR also works in the admin area, so she gets a way back to it.
  const items: NavItem[] = user.role === "hr" ? [{ href: "/admin", label: "Overview", icon: "overview" }, ...ITEMS] : ITEMS;
  return (
    <AppShell items={items} user={user} roleLabel={ROLE_LABEL[user.role]}>
      {children}
    </AppShell>
  );
}
