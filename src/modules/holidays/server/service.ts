import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";

const col = () => adminDb().collection("holidays");

export type HolidayRow = { date: string; name: string };

/** Company holidays whose date falls in from..to (inclusive), as date -> name. */
export async function holidaysInRange(from: string, to: string): Promise<Map<string, string>> {
  const snap = await col().where("date", ">=", from).where("date", "<=", to).get();
  return new Map(snap.docs.map((d) => [String(d.data().date), String(d.data().name ?? "Holiday")]));
}

export async function listHolidays(year: string): Promise<HolidayRow[]> {
  return [...(await holidaysInRange(`${year}-01-01`, `${year}-12-31`))].map(([date, name]) => ({ date, name })).sort((a, b) => a.date.localeCompare(b.date));
}

/** Admin or HR. One holiday per date: adding again renames it. */
export async function saveHoliday(actorUid: string, date: string, name: string) {
  await col().doc(date).set({ date, name, updatedBy: actorUid, updatedAt: FieldValue.serverTimestamp() });
  await adminDb().collection("auditLogs").add({ action: "HOLIDAY_SAVED", targetUid: null, performedBy: actorUid, detail: { date, name }, createdAt: FieldValue.serverTimestamp() });
}

export async function removeHoliday(actorUid: string, date: string) {
  const ref = col().doc(date);
  if (!(await ref.get()).exists) throw new ApiError(404, "Holiday not found.");
  await ref.delete();
  await adminDb().collection("auditLogs").add({ action: "HOLIDAY_REMOVED", targetUid: null, performedBy: actorUid, detail: { date }, createdAt: FieldValue.serverTimestamp() });
}
