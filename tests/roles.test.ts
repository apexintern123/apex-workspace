import { beforeEach, describe, expect, it, vi } from "vitest";
import { isStaff, parseRole } from "@/types";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

type State = { kind: string; role?: string };
let current: State = { kind: "anonymous" };
vi.mock("@/lib/auth/session", () => ({ getAccessState: async () => current }));

import { homeFor, requireAdminApi, requireEmployeePage, requireStaffApi, requireStaffPage, requireWorkerApi } from "@/lib/auth/guards";

const as = (role: string): State => ({ kind: "active", role });
const allowed = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
    return true;
  } catch {
    return false;
  }
};

describe("roles", () => {
  beforeEach(() => {
    current = { kind: "anonymous" };
  });

  it("parses unknown values as employee", () => {
    expect(parseRole("admin")).toBe("admin");
    expect(parseRole("hr")).toBe("hr");
    expect(parseRole("worker")).toBe("worker");
    expect(parseRole(undefined)).toBe("worker");
    expect(parseRole("root")).toBe("worker");
  });

  it("treats admin and HR as staff", () => {
    expect(isStaff("admin")).toBe(true);
    expect(isStaff("hr")).toBe(true);
    expect(isStaff("worker")).toBe(false);
  });

  // role -> [admin-only API, staff API, clock in/out API]
  const matrix: Record<string, [boolean, boolean, boolean]> = {
    admin: [true, true, false],
    hr: [false, true, true],
    worker: [false, false, true],
  };
  for (const [role, [adminOnly, staff, clock]] of Object.entries(matrix)) {
    it(`${role}: API permissions`, async () => {
      current = as(role);
      expect(await allowed(requireAdminApi)).toBe(adminOnly);
      expect(await allowed(requireStaffApi)).toBe(staff);
      expect(await allowed(requireWorkerApi)).toBe(clock);
    });
  }

  it("page areas and home screens match the roles", async () => {
    current = as("hr");
    expect(await allowed(requireStaffPage)).toBe(true);
    expect(await allowed(requireEmployeePage)).toBe(true);
    expect(homeFor(current as never)).toBe("/admin");

    current = as("admin");
    expect(await allowed(requireStaffPage)).toBe(true);
    expect(await allowed(requireEmployeePage)).toBe(false);

    current = as("worker");
    expect(await allowed(requireStaffPage)).toBe(false);
    expect(await allowed(requireEmployeePage)).toBe(true);
    expect(homeFor(current as never)).toBe("/dashboard");
  });

  it("signed-out, pending and disabled people get nothing", async () => {
    for (const kind of ["anonymous", "pending", "disabled"]) {
      current = { kind };
      expect(await allowed(requireStaffApi)).toBe(false);
      expect(await allowed(requireWorkerApi)).toBe(false);
      expect(await allowed(requireAdminApi)).toBe(false);
      expect(await allowed(requireStaffPage)).toBe(false);
      expect(await allowed(requireEmployeePage)).toBe(false);
    }
  });
});

import { roleSchema } from "@/lib/validation/employees";

describe("role change input", () => {
  it("accepts only the three roles", () => {
    for (const role of ["admin", "hr", "worker"]) expect(roleSchema.safeParse({ role }).success).toBe(true);
    for (const role of ["root", "", "ADMIN", undefined]) expect(roleSchema.safeParse({ role }).success).toBe(false);
  });
});

import { canAssignRole } from "@/types";

describe("who can give which role at approval", () => {
  it("admins give any role, HR only Employee, employees none", () => {
    for (const r of ["worker", "hr", "admin"] as const) expect(canAssignRole("admin", r)).toBe(true);
    expect(canAssignRole("hr", "worker")).toBe(true);
    expect(canAssignRole("hr", "hr")).toBe(false);
    expect(canAssignRole("hr", "admin")).toBe(false);
    for (const r of ["worker", "hr", "admin"] as const) expect(canAssignRole("worker", r)).toBe(false);
  });
});
