import type { EmploymentStatus, Role } from "@/types";

export type PendingRow = {
  uid: string;
  name: string;
  email: string;
  requestedAt: string | null;
};

export type EmployeeRow = {
  uid: string;
  name: string;
  email: string;
  employeeId: string;
  role: Role;
  employmentStatus: EmploymentStatus;
  joiningDate: string;
};

export type EmployeeDetail = EmployeeRow & {
  hourlyRate: number | null;
  monthlySalary: number | null;
  flexibleHours: boolean;
};
