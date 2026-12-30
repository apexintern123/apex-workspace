import type { EmploymentStatus, Role } from "@/types";

export type PendingRow = {
  uid: string;
  name: string;
  email: string;
  requestedAt: string | null;
  onboarding: "in_progress" | "submitted" | "changes_requested";
};

export type EmployeeRow = {
  uid: string;
  name: string;
  email: string;
  employeeId: string;
  role: Role;
  employmentStatus: EmploymentStatus;
  joiningDate: string;
  /** One of the company departments, or empty for people added before departments existed (and administrators). */
  department: string;
  designation: string;
};

export type EmployeeDetail = EmployeeRow & {
  monthlySalary: number | null;
  flexibleHours: boolean;
};
