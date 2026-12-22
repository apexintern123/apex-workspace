export type AttendanceSettings = {
  /** "HH:mm" in IST. Arriving after this plus the grace period counts as late. */
  lateAfter: string;
  graceMinutes: number;
  /** 0 = Sunday ... 6 = Saturday. */
  weeklyOff: number[];
};

export const DEFAULT_SETTINGS: AttendanceSettings = {
  lateAfter: "10:00",
  graceMinutes: 15,
  weeklyOff: [0],
};
