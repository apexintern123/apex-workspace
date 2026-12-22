import { shiftDateKey } from "@/lib/time";

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** "2026-12" to its first and last day, the neighbouring months and a label. */
export function monthRange(month: string) {
  const from = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const nextFrom = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return {
    from,
    to: shiftDateKey(nextFrom, -1),
    prev: shiftDateKey(from, -1).slice(0, 7),
    next: nextFrom.slice(0, 7),
    label: new Date(`${from}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }),
  };
}

export const formatInr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(n);

/** 615 -> "10:15 am" */
export function clock12(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
