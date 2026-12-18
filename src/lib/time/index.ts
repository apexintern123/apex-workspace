import { BRAND } from "@/config/brand";

/** Format seconds as "8h 45m". Under one minute shows "0m". */
export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

/** Seconds between two instants. Pass server-generated timestamps only. */
export function secondsBetween(start: Date, end: Date): number {
  return Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000));
}

/** Display an instant in Asia/Kolkata, e.g. "18 Dec 2026, 1:56 pm". */
export function formatIst(date: Date): string {
  return new Intl.DateTimeFormat(BRAND.locale, {
    timeZone: BRAND.timezone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** Calendar date key in Asia/Kolkata, e.g. "2026-12-18". Used for attendance.dateKey. */
export function istDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BRAND.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
