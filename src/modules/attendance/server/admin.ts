import "server-only";
import { FieldValue, Timestamp, type DocumentData, type Transaction } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { istDateKey, istLocalToDate, secondsBetween, startOfIstDay } from "@/lib/time";
import type { AddSessionInput, EditSessionInput } from "@/lib/validation/attendance";
import type { AdminSessionRow, OverviewData, WorkingNowRow } from "../types";
import { onLeaveToday } from "@/modules/leave/server/service";
import { toRow } from "./service";

const MAX_SESSION_SECONDS = 24 * 60 * 60;
const LIST_LIMIT = 500;

function toAdminRow(id: string, x: DocumentData): AdminSessionRow {
  return {
    ...toRow(id, x),
    uid: String(x.uid ?? ""),
    employeeId: String(x.employeeId ?? ""),
    name: String(x.employeeNameSnapshot ?? ""),
    edited: x.edited === true || x.addedByAdmin === true,
    missed: x.missedClockOut === true,
    waived: x.penaltyWaived === true,
  };
}

const isIndexError = (e: unknown) =>
  (e as { code?: number })?.code === 9 || String((e as Error)?.message).includes("FAILED_PRECONDITION");

/** Live numbers for the admin overview. Open sessions come from activeSessions, the source of truth. */
export async function getOverview(): Promise<OverviewData> {
  const db = adminDb();
  const now = new Date();
  const today = istDateKey(now);
  const dayStart = startOfIstDay(today);

  const [usersSnap, activeSnap, todaySnap, leaveUids] = await Promise.all([
    db.collection("users").where("employmentStatus", "==", "active").get(),
    db.collection("activeSessions").get(),
    db.collection("attendance").where("dateKey", "==", today).get(),
    onLeaveToday(today),
  ]);

  // Employees and HR clock in. Administrators do not, so they are not counted.
  const workers = new Map(usersSnap.docs.filter((d) => d.data().role !== "admin").map((d) => [d.id, d.data()]));

  const workingNow: WorkingNowRow[] = [];
  let secondsToday = 0;
  for (const d of activeSnap.docs) {
    const w = workers.get(d.id);
    if (!w) continue;
    const since = (d.data().clockInAt as Timestamp).toDate();
    workingNow.push({
      uid: d.id,
      name: String(w.name ?? ""),
      employeeId: String(w.employeeId ?? ""),
      since: since.toISOString(),
      stale: istDateKey(since) !== today,
    });
    // Only the part of an open session that falls on today counts toward today's hours.
    secondsToday += secondsBetween(since > dayStart ? since : dayStart, now);
  }
  workingNow.sort((a, b) => a.since.localeCompare(b.since));

  const workingUids = new Set(workingNow.map((w) => w.uid));
  const completedUids = new Set<string>();
  for (const d of todaySnap.docs) {
    const x = d.data();
    if (x.status === "COMPLETED" && typeof x.durationSeconds === "number") {
      secondsToday += x.durationSeconds;
      if (workers.has(String(x.uid)) && !workingUids.has(String(x.uid))) completedUids.add(String(x.uid));
    }
  }

  return {
    totalEmployees: workers.size,
    working: workingUids.size,
    completed: completedUids.size,
    // People on approved leave are not "missing".
    onLeave: [...workers.keys()].filter((id) => leaveUids.has(id) && !workingUids.has(id) && !completedUids.has(id)).length,
    notClockedIn:
      workers.size -
      workingUids.size -
      completedUids.size -
      [...workers.keys()].filter((id) => leaveUids.has(id) && !workingUids.has(id) && !completedUids.has(id)).length,
    secondsToday,
    workingNow,
    serverNow: now.toISOString(),
  };
}

type ListParams = { from: string; to: string; uid?: string };

/** Sessions in a date range (IST dates), optionally for one employee. Newest first. */
export async function listAttendance({ from, to, uid }: ListParams) {
  try {
    let q = adminDb().collection("attendance").where("dateKey", ">=", from).where("dateKey", "<=", to);
    if (uid) q = q.where("uid", "==", uid);
    const snap = await q.limit(LIST_LIMIT + 1).get();
    const rows = snap.docs.slice(0, LIST_LIMIT).map((d) => toAdminRow(d.id, d.data()));
    rows.sort((a, b) => b.clockInAt.localeCompare(a.clockInAt));
    const totalSeconds = rows.reduce((s, r) => s + (r.durationSeconds ?? 0), 0);
    return { rows, totalSeconds, truncated: snap.size > LIST_LIMIT, indexMissing: false };
  } catch (e) {
    if (isIndexError(e)) return { rows: [], totalSeconds: 0, truncated: false, indexMissing: true };
    throw e;
  }
}

export async function listSessionsForAdmin(uid: string, limit: number) {
  try {
    const snap = await adminDb()
      .collection("attendance")
      .where("uid", "==", uid)
      .orderBy("clockInAt", "desc")
      .limit(limit)
      .get();
    return { rows: snap.docs.map((d) => toAdminRow(d.id, d.data())), indexMissing: false };
  } catch (e) {
    if (isIndexError(e)) return { rows: [] as AdminSessionRow[], indexMissing: true };
    throw e;
  }
}

function parseTimes(clockIn: string, clockOut: string | null | undefined, now: Date) {
  const start = istLocalToDate(clockIn);
  if (!start) throw new ApiError(400, "The clock-in time is not valid.");
  const end = clockOut ? istLocalToDate(clockOut) : null;
  if (clockOut && !end) throw new ApiError(400, "The clock-out time is not valid.");

  const limit = now.getTime() + 60_000;
  if (start.getTime() > limit || (end && end.getTime() > limit)) {
    throw new ApiError(400, "Times can't be in the future.");
  }
  if (end) {
    if (end <= start) throw new ApiError(400, "Clock-out must be after clock-in.");
    if (secondsBetween(start, end) > MAX_SESSION_SECONDS) {
      throw new ApiError(400, "A single session can't be longer than 24 hours. Split it into two sessions.");
    }
  }
  return { start, end };
}

/** Rejects a session that overlaps another one for the same employee. Must run before any writes. */
async function assertNoOverlap(tx: Transaction, uid: string, start: Date, end: Date | null, ignoreId?: string) {
  const until = end ?? new Date();
  const snap = await tx.get(
    adminDb()
      .collection("attendance")
      .where("uid", "==", uid)
      .where("clockInAt", "<", Timestamp.fromDate(until))
      .orderBy("clockInAt", "desc")
      .limit(6),
  );
  for (const d of snap.docs) {
    if (d.id === ignoreId) continue;
    const x = d.data();
    const otherStart = (x.clockInAt as Timestamp).toDate();
    const otherEnd = x.clockOutAt ? (x.clockOutAt as Timestamp).toDate() : new Date();
    if (otherStart < until && otherEnd > start) {
      throw new ApiError(409, "This overlaps another session for the same employee. Adjust the times.");
    }
  }
}

const snapshotOf = (x: DocumentData) => ({
  clockInAt: tsToIso(x.clockInAt),
  clockOutAt: tsToIso(x.clockOutAt),
  durationSeconds: x.durationSeconds ?? null,
  status: x.status,
});

export async function editSession(adminUid: string, id: string, input: EditSessionInput) {
  const db = adminDb();
  const ref = db.collection("attendance").doc(id);
  const now = new Date();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Attendance record not found.");
    const cur = snap.data() ?? {};
    const uid = String(cur.uid);
    const isOpen = cur.status === "WORKING";
    // Fixing a forgotten clock-out by hand: the miss stays on record (HR can waive the penalty).
    const wasMissed = cur.missedClockOut === true || (cur.status !== "COMPLETED" && String(cur.dateKey) < istDateKey(now));

    const { start, end } = parseTimes(input.clockIn, input.clockOut, now);
    if (!isOpen && !end) throw new ApiError(400, "A completed session needs a clock-out time.");

    const activeRef = db.collection("activeSessions").doc(uid);
    const activeSnap = isOpen ? await tx.get(activeRef) : null;
    await assertNoOverlap(tx, uid, start, end, id);

    const durationSeconds = end ? secondsBetween(start, end) : null;
    const next = {
      clockInAt: Timestamp.fromDate(start),
      clockOutAt: end ? Timestamp.fromDate(end) : null,
      durationSeconds,
      status: end ? "COMPLETED" : "WORKING",
      dateKey: istDateKey(start),
    };

    tx.update(ref, {
      ...next,
      edited: true,
      ...(wasMissed ? { missedClockOut: true } : {}),
      lastEditedBy: adminUid,
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (isOpen && end) tx.delete(activeRef);
    else if (isOpen && activeSnap?.exists) tx.update(activeRef, { clockInAt: next.clockInAt });

    tx.set(db.collection("attendanceEvents").doc(), {
      attendanceId: id,
      employeeId: String(cur.employeeId ?? ""),
      eventType: "ADMIN_EDIT",
      oldValue: snapshotOf(cur),
      newValue: snapshotOf(next),
      performedBy: adminUid,
      reason: input.reason,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

export async function addSession(adminUid: string, input: AddSessionInput) {
  const db = adminDb();
  const now = new Date();
  const userRef = db.collection("users").doc(input.uid);
  const ref = db.collection("attendance").doc();

  await db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    const user = userSnap.data();
    if (!userSnap.exists || !user || user.role === "admin") throw new ApiError(404, "Employee not found.");

    const { start, end } = parseTimes(input.clockIn, input.clockOut, now);
    if (!end) throw new ApiError(400, "A clock-out time is required.");
    await assertNoOverlap(tx, input.uid, start, end);

    const durationSeconds = secondsBetween(start, end);
    const doc = {
      uid: input.uid,
      employeeId: String(user.employeeId ?? ""),
      employeeNameSnapshot: String(user.name ?? ""),
      clockInAt: Timestamp.fromDate(start),
      clockOutAt: Timestamp.fromDate(end),
      durationSeconds,
      status: "COMPLETED",
      dateKey: istDateKey(start),
      addedByAdmin: true,
      createdBy: adminUid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    tx.set(ref, doc);
    tx.set(db.collection("attendanceEvents").doc(), {
      attendanceId: ref.id,
      employeeId: doc.employeeId,
      eventType: "ADMIN_ADD",
      oldValue: null,
      newValue: snapshotOf(doc),
      performedBy: adminUid,
      reason: input.reason,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}
