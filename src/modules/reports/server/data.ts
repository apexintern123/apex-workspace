import "server-only";
import type { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { approvedLeavesInRange } from "@/modules/leave/server/service";
import { holidaysInRange } from "@/modules/holidays/server/service";
import { getSettings } from "@/modules/settings/server/service";
import { buildReport } from "../compute";
import type { Report, SessionInput, WorkerInput } from "../types";

export const MAX_RANGE_DAYS = 92;
const MAX_SESSIONS = 10_000;

type Params = { from: string; to: string; uid?: string; department?: string };
type Result = { report: Report | null; truncated: boolean; indexMissing: boolean };

export async function loadReport({ from, to, uid, department }: Params): Promise<Result> {
  const db = adminDb();
  try {
    let q = db.collection("attendance").where("dateKey", ">=", from).where("dateKey", "<=", to);
    if (uid) q = q.where("uid", "==", uid);

    const [settings, usersSnap, sessionSnap, leaves, holidays] = await Promise.all([
      getSettings(),
      db.collection("users").get(),
      q.limit(MAX_SESSIONS + 1).get(),
      approvedLeavesInRange(from, to, uid),
      holidaysInRange(from, to),
    ]);

    const workers: WorkerInput[] = usersSnap.docs
      .filter((d) => !uid || d.id === uid)
      .filter((d) => d.data().role !== "admin")
      .filter((d) => !department || (department === "none" ? !d.data().department : d.data().department === department))
      .map((d) => {
        const x = d.data();
        return {
          uid: d.id,
          name: String(x.name ?? ""),
          employeeId: String(x.employeeId ?? ""),
          joiningDate: String(x.joiningDate ?? "0000-00-00"),
          active: x.employmentStatus === "active",
          flexible: x.flexibleHours === true,
          department: String(x.department ?? ""),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const sessions: SessionInput[] = sessionSnap.docs.slice(0, MAX_SESSIONS).map((d) => {
      const x = d.data();
      return {
        uid: String(x.uid),
        clockIn: (x.clockInAt as Timestamp).toDate(),
        clockOut: x.clockOutAt ? (x.clockOutAt as Timestamp).toDate() : null,
        durationSeconds: typeof x.durationSeconds === "number" ? x.durationSeconds : null,
        edited: x.edited === true || x.addedByAdmin === true,
        lateExcused: x.lateExcused === true,
        missed: x.missedClockOut === true,
        waived: x.penaltyWaived === true,
        tasks: Array.isArray(x.tasks) ? (x.tasks as { done?: unknown }[]).map((t) => ({ done: typeof t.done === "boolean" ? t.done : null })) : [],
      };
    });

    const report = buildReport({ from, to, workers, sessions, settings, now: new Date(), leaves, holidays });
    return { report, truncated: sessionSnap.size > MAX_SESSIONS, indexMissing: false };
  } catch (e) {
    const err = e as { code?: number; message?: string };
    if (err.code === 9 || err.message?.includes("FAILED_PRECONDITION")) {
      return { report: null, truncated: false, indexMissing: true };
    }
    throw e;
  }
}
