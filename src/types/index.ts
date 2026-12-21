/** admin: runs the portal. hr: monitors employees and clocks in herself. worker: an employee. */
export type Role = "admin" | "hr" | "worker";
export const ROLE_LABEL: Record<Role, string> = { admin: "Administrator", hr: "HR", worker: "Employee" };
export const parseRole = (v: unknown): Role => (v === "admin" || v === "hr" ? v : "worker");
/** Who may give which role at approval: administrators any role, HR only Employee. */
export const canAssignRole = (actor: Role, target: Role) => actor === "admin" || (actor === "hr" && target === "worker");
/** Staff can open the admin area (admins and HR). */
export const isStaff = (r: Role) => r === "admin" || r === "hr";
export type EmploymentStatus = "active" | "inactive";
export type AttendanceStatus = "WORKING" | "COMPLETED" | "INCOMPLETE";
