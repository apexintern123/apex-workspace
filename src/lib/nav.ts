import type { NavItem } from "@/components/layout/NavLinks";
import type { Role } from "@/types";

export type NavGroup = { heading?: string; items: NavItem[] };
/** tabs: the short bottom bar for daily use. more: everything else, shown in the drawer. */
export type NavModel = { tabs: NavItem[]; more: NavGroup[] };

/** One menu per role, the same on every screen, so nobody sees the menu change as they move around. */
export function navFor(role: Role): NavModel {
  const profile: NavItem = { href: "/dashboard/profile", label: "Profile", icon: "profile" };

  if (role === "admin") {
    return {
      tabs: [
        { href: "/admin", label: "Home", icon: "overview", exact: true },
        { href: "/admin/employees", label: "People", icon: "employees" },
        { href: "/admin/requests", label: "Approvals", icon: "approvals" },
        { href: "/admin/payroll", label: "Payroll", icon: "payroll" },
      ],
      more: [
        {
          heading: "Team",
          items: [
            { href: "/admin/attendance", label: "Attendance", icon: "attendance" },
            { href: "/admin/reports", label: "Reports", icon: "reports" },
            { href: "/admin/holidays", label: "Holidays", icon: "holidays" },
            { href: "/admin/offers", label: "Offer letters", icon: "offers" },
          ],
        },
        {
          heading: "Admin",
          items: [
            { href: "/admin/settings", label: "Settings", icon: "settings" },
            { href: "/admin/system", label: "System", icon: "system" },
          ],
        },
      ],
    };
  }
  if (role === "hr") {
    return {
      tabs: [
        { href: "/admin", label: "Home", icon: "overview", exact: true },
        { href: "/dashboard", label: "Clock in", icon: "attendance", exact: true },
        { href: "/admin/employees", label: "People", icon: "employees" },
        { href: "/dashboard/requests", label: "Requests", icon: "expenses" },
      ],
      more: [
        {
          heading: "Team",
          items: [
            { href: "/admin/attendance", label: "Attendance", icon: "attendance" },
            { href: "/admin/reports", label: "Reports", icon: "reports" },
            { href: "/admin/requests", label: "Approvals", icon: "approvals" },
            { href: "/admin/payroll", label: "Payroll", icon: "payroll" },
            { href: "/admin/holidays", label: "Holidays", icon: "holidays" },
            { href: "/admin/offers", label: "Offer letters", icon: "offers" },
          ],
        },
        { heading: "My work", items: [profile] },
      ],
    };
  }
  return {
    tabs: [
      { href: "/dashboard", label: "Today", icon: "attendance", exact: true },
      { href: "/dashboard/requests", label: "Requests", icon: "expenses" },
      profile,
    ],
    more: [],
  };
}
