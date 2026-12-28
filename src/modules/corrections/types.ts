export type CorrectionStatus = "pending" | "approved" | "rejected" | "withdrawn";

export type CorrectionRow = {
  id: string;
  uid: string;
  employeeId: string;
  name: string;
  attendanceId: string;
  /** IST date of the forgotten clock-out. */
  dateKey: string;
  clockIn: string;
  /** The clock-out time the employee says is right. */
  clockOut: string;
  note: string;
  status: CorrectionStatus;
  createdAt: string | null;
  decisionNote: string;
};
