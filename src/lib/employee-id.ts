import type { Role } from "@/types";

/** IDs are handed out in approval order, in two sequences: EMP-001... for employees and HR, ADMIN-001... for administrators. */
export const EMPLOYEE_ID_PREFIX = "EMP-";
export const ADMIN_ID_PREFIX = "ADMIN-";

export const idPrefixFor = (role: Role) => (role === "admin" ? ADMIN_ID_PREFIX : EMPLOYEE_ID_PREFIX);

export function formatEmployeeId(n: number, role: Role = "worker"): string {
  return `${idPrefixFor(role)}${String(n).padStart(3, "0")}`;
}
