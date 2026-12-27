import type { HrReview } from "@/modules/requests/types";

export type LeaveStatus = "pending" | "approved" | "rejected" | "withdrawn";

export type LeaveRow = {
  id: string;
  uid: string;
  employeeId: string;
  name: string;
  from: string;
  to: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  /** Set by the admin when approving. */
  paid: boolean | null;
  createdAt: string | null;
  decidedAt: string | null;
  decisionNote: string;
  hr: HrReview;
};
