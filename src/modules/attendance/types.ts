import type { AttendanceStatus } from "@/types";

export type SessionRow = {
  id: string;
  clockInAt: string;
  clockOutAt: string | null;
  durationSeconds: number | null;
  status: AttendanceStatus;
  dateKey: string;
};

export type AdminSessionRow = SessionRow & {
  uid: string;
  employeeId: string;
  name: string;
  edited: boolean;
  missed: boolean;
  waived: boolean;
};

export type WorkingNowRow = {
  uid: string;
  name: string;
  employeeId: string;
  since: string;
  stale: boolean; // started before today and never closed
};

export type OverviewData = {
  totalEmployees: number;
  working: number;
  completed: number;
  notClockedIn: number;
  onLeave: number;
  secondsToday: number;
  workingNow: WorkingNowRow[];
  serverNow: string;
};
