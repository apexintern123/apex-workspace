import type { AttendanceStatus } from "@/types";

export type SessionRow = {
  id: string;
  clockInAt: string;
  clockOutAt: string | null;
  durationSeconds: number | null;
  status: AttendanceStatus;
  dateKey: string;
};
