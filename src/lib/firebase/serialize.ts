import type { Timestamp } from "firebase-admin/firestore";

/** Firestore Timestamp to ISO string, so values can cross into client components. */
export function tsToIso(value: unknown): string | null {
  const ts = value as Timestamp | null | undefined;
  return ts && typeof ts.toDate === "function" ? ts.toDate().toISOString() : null;
}
