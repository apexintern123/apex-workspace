import type { HrReview } from "@/modules/requests/types";

export type ExpenseStatus = "pending" | "approved" | "rejected" | "withdrawn";

export type ExpenseRow = {
  id: string;
  uid: string;
  employeeId: string;
  name: string;
  amount: number;
  date: string;
  category: string;
  note: string;
  status: ExpenseStatus;
  createdAt: string | null;
  decidedAt: string | null;
  decisionNote: string;
  /** "YYYY-MM": the payroll month an approved claim is paid with. */
  payrollMonth: string | null;
  hr: HrReview;
};
