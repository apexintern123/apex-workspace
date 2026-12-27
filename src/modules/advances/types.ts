import type { HrReview } from "@/modules/requests/types";

export type AdvanceStatus = "pending" | "approved" | "rejected" | "withdrawn";

export type AdvanceRow = {
  id: string;
  uid: string;
  employeeId: string;
  name: string;
  amount: number;
  reason: string;
  status: AdvanceStatus;
  createdAt: string | null;
  decidedAt: string | null;
  decisionNote: string;
  /** "YYYY-MM": the payroll month the advance is cut from. */
  payrollMonth: string | null;
  hr: HrReview;
};
