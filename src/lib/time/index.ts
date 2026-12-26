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

/** "09:05:32" for the live timer. */
export function formatHms(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return [h, m, s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

const istFormat = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(BRAND.locale, { timeZone: BRAND.timezone, ...options });

/** "9:05 am" in Asia/Kolkata. */
export function formatIstTime(date: Date): string {
  return istFormat({ hour: "numeric", minute: "2-digit", hour12: true }).format(date);
}

/** "9:05:32 am" in Asia/Kolkata, for the live clock. */
export function formatIstClock(date: Date): string {
  return istFormat({ hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true }).format(date);
}

/** "Fri, 18 Dec" in Asia/Kolkata. */
export function formatIstDay(date: Date): string {
  return istFormat({ weekday: "short", day: "numeric", month: "short" }).format(date);
}

/** "Friday, 18 December 2026" in Asia/Kolkata. */
export function formatIstLongDate(date: Date): string {
  return istFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date);
}

/** Move a "YYYY-MM-DD" date key by whole days. */
export function shiftDateKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing the date key. */
export function weekStartKey(key: string): string {
  const dow = (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
  return shiftDateKey(key, -dow);
}

export function monthStartKey(key: string): string {
  return `${key.slice(0, 8)}01`;
}

/** Start of an IST calendar day as an instant. India has no daylight saving, so +05:30 is fixed. */
export function startOfIstDay(key: string): Date {
  return new Date(`${key}T00:00:00+05:30`);
}

/** "2026-12-18T09:05" typed in IST (datetime-local input) to an instant. Returns null if invalid. */
export function istLocalToDate(local: string): Date | null {
  const d = new Date(`${local}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Instant to "2026-12-18T09:05" in IST, for prefilling datetime-local inputs. */
export function dateToIstLocal(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BRAND.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

/** Minutes since midnight in IST (0 to 1439). Used for "late" checks. */
export function istMinutesOfDay(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: BRAND.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return (get("hour") % 24) * 60 + get("minute");
}

/** Whole days from one date key to another, inclusive of both ends. */
export function daysInRange(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

/** "2026-12-21" to "21 Dec 2026". */
export function formatDateKey(key: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
