import { describe, expect, it } from "vitest";
import { navFor } from "@/lib/nav";
import type { Role } from "@/types";

const all = (role: Role) => {
  const m = navFor(role);
  return [...m.tabs, ...m.more.flatMap((g) => g.items)].map((i) => i.href);
};

describe("menus", () => {
  it("keeps the bottom bar short for every role", () => {
    for (const role of ["admin", "hr", "worker"] as const) expect(navFor(role).tabs.length).toBeLessThanOrEqual(4);
  });

  it("lists each page once per role", () => {
    for (const role of ["admin", "hr", "worker"] as const) expect(new Set(all(role)).size).toBe(all(role).length);
  });

  it("employees see only their own area", () => {
    expect(all("worker").every((h) => h.startsWith("/dashboard"))).toBe(true);
    expect(all("worker")).toContain("/dashboard/requests");
  });

  it("admins see only the admin area (they do not clock in) and Approvals", () => {
    expect(all("admin").every((h) => h.startsWith("/admin"))).toBe(true);
    expect(all("admin")).toContain("/admin/requests");
    expect(all("admin")).toContain("/admin/settings");
  });

  it("HR gets the team pages plus clock in and requests, but not settings or approvals", () => {
    const hr = all("hr");
    for (const h of ["/admin", "/admin/employees", "/admin/payroll", "/dashboard", "/dashboard/requests"]) expect(hr).toContain(h);
    expect(hr).not.toContain("/admin/settings");
    expect(hr).not.toContain("/admin/requests");
  });
});
