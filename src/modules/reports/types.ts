import type { AttendanceSettings } from "@/modules/settings/types";

export type DayStatus = "PRESENT" | "LATE" | "ABSENT" | "OFF" | "NOT_YET" | "NA" | "LEAVE" | "HOLIDAY";

/** Approved leave for one person, whole days from..to (IST dates). */
export type LeaveInput = { uid: string; from: string; to: string; paid: boolean };

export type SessionInput = {
  uid: string;
  clockIn: Date;
  clockOut: Date | null;
  durationSeconds: number | null;
  edited: boolean;
  /** An admin forgave the late mark for this day. */
  lateExcused?: boolean;
  /** Forgot to clock out: the session was closed without a clock-out, or fixed afterwards. */
  missed?: boolean;
  /** HR or an admin waived the penalty for this forgotten clock-out. */
  waived?: boolean;
  /** The day's to-do list; `done` is null until clock-out. */
  tasks?: { done: boolean | null }[];
};

export type WorkerInput = {
  uid: string;
  name: string;
  employeeId: string;
  joiningDate: string;
  active: boolean;
  /** Flexible hours: never marked late or absent. Hours still count. */
  flexible?: boolean;
  /** Company department ("" when not set). */
  department?: string;
};

export type DayCell = {
  date: string;
  status: DayStatus;
  firstIn: Date | null;
  lastOut: Date | null;
  sessions: number;
  seconds: number;
  lateByMinutes: number;
  note: string;
  /** On a LEAVE day: whether the leave is paid. */
  leavePaid?: boolean;
  /** A forgotten clock-out happened this day (it stays flagged after a correction). */
  missed?: boolean;
  waived?: boolean;
  /** Company holiday name, when this date is one (even if someone worked, or it is a weekly off). */
  holiday?: string;
};

export type EmployeeReport = {
  worker: WorkerInput;
  days: DayCell[];
  present: number; // on time plus late
  late: number;
  absent: number;
  /** Days of approved leave on working days. */
  leave: number;
  expectedDays: number;
  sessions: number;
  totalSeconds: number;
  avgSecondsPerPresentDay: number;
};

export type Report = {
  from: string;
  to: string;
  days: string[];
  employees: EmployeeReport[];
  totals: {
    sessions: number;
    seconds: number;
    present: number;
    late: number;
    absent: number;
    avgSecondsPerPresentDay: number;
  };
  settings: AttendanceSettings;
  todayKey: string;
  generatedAt: Date;
  sessionList: (SessionInput & { name: string; employeeId: string; date: string })[];
};
