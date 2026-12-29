import "server-only";
import { FieldValue, Timestamp, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { istDateKey, secondsBetween } from "@/lib/time";
import type { AttendanceStatus } from "@/types";
import type { ClockInInput, ClockOutInput } from "@/lib/validation/attendance";
import type { SessionRow, TaskItem } from "../types";

type Worker = { uid: string; name: string; employeeId: string };

export function toRow(id: string, x: DocumentData): SessionRow {
  return {
    id,
    clockInAt: tsToIso(x.clockInAt) ?? new Date(0).toISOString(),
    clockOutAt: tsToIso(x.clockOutAt),
    durationSeconds: typeof x.durationSeconds === "number" ? x.durationSeconds : null,
    status: x.status as AttendanceStatus,
    dateKey: String(x.dateKey ?? ""),
    tasks: Array.isArray(x.tasks)
      ? (x.tasks as { text?: unknown; done?: unknown }[]).map((t): TaskItem => ({ text: String(t.text ?? ""), done: typeof t.done === "boolean" ? t.done : null }))
      : [],
    extraWork: String(x.extraWork ?? ""),
    endNote: String(x.endNote ?? ""),
  };
}

/**
 * A session left open from an earlier day is a forgotten clock-out. It is closed here with no clock-out time
 * (nobody knows when they left), flagged, and the person can ask HR to correct it.
 * Runs when someone opens the app, clocks in or clocks out, so no scheduled job is needed.
 */
export async function settleStaleSession(uid: string): Promise<boolean> {
  const db = adminDb();
  const today = istDateKey(new Date());
  const activeRef = db.collection("activeSessions").doc(uid);
  const peek = await activeRef.get();
  const since = peek.data()?.clockInAt?.toDate?.() as Date | undefined;
  if (!peek.exists || !since || istDateKey(since) >= today) return false;

  return db.runTransaction(async (tx) => {
    const active = await tx.get(activeRef);
    if (!active.exists) return false;
    const attendanceRef = db.collection("attendance").doc(String(active.data()?.attendanceId));
    const attendance = await tx.get(attendanceRef);
    tx.delete(activeRef);
    if (attendance.exists && attendance.data()?.uid === uid && attendance.data()?.status === "WORKING") {
      tx.update(attendanceRef, { status: "INCOMPLETE", missedClockOut: true, updatedAt: FieldValue.serverTimestamp() });
      tx.set(db.collection("attendanceEvents").doc(), {
        attendanceId: attendanceRef.id,
        employeeId: String(attendance.data()?.employeeId ?? ""),
        eventType: "MISSED_CLOCK_OUT",
        oldValue: { status: "WORKING" },
        newValue: { status: "INCOMPLETE" },
        performedBy: "system",
        reason: "Still clocked in from an earlier day",
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    return true;
  });
}

/**
 * Clock in. The timestamp comes from the server clock, never the browser.
 * A transaction on activeSessions/{uid} guarantees one open session per employee,
 * even if two requests arrive at the same instant.
 */
export async function clockIn(worker: Worker, input: ClockInInput) {
  await settleStaleSession(worker.uid);
  const db = adminDb();
  const now = new Date();
  const activeRef = db.collection("activeSessions").doc(worker.uid);
  const attendanceRef = db.collection("attendance").doc();

  await db.runTransaction(async (tx) => {
    const active = await tx.get(activeRef);
    if (active.exists) throw new ApiError(409, "You are already clocked in.");

    const clockInAt = Timestamp.fromDate(now);
    tx.set(attendanceRef, {
      uid: worker.uid,
      employeeId: worker.employeeId,
      employeeNameSnapshot: worker.name,
      clockInAt,
      clockOutAt: null,
      durationSeconds: null,
      status: "WORKING",
      dateKey: istDateKey(now),
      tasks: input.tasks.map((text) => ({ text, done: null })),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(activeRef, { uid: worker.uid, attendanceId: attendanceRef.id, clockInAt });
    tx.set(db.collection("attendanceEvents").doc(), {
      attendanceId: attendanceRef.id,
      employeeId: worker.employeeId,
      eventType: "CLOCK_IN",
      oldValue: null,
      newValue: { clockInAt: now.toISOString() },
      performedBy: worker.uid,
      reason: null,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Clock out. Duration is the difference between two server-side timestamps. */
export async function clockOut(worker: Worker, input: ClockOutInput) {
  await settleStaleSession(worker.uid);
  const db = adminDb();
  const now = new Date();
  const activeRef = db.collection("activeSessions").doc(worker.uid);

  await db.runTransaction(async (tx) => {
    const active = await tx.get(activeRef);
    if (!active.exists) throw new ApiError(409, "You are not clocked in.");

    const attendanceRef = db.collection("attendance").doc(String(active.data()?.attendanceId));
    const attendance = await tx.get(attendanceRef);
    if (!attendance.exists || attendance.data()?.uid !== worker.uid) {
      tx.delete(activeRef);
      throw new ApiError(409, "Your open session could not be found. Please try again.");
    }

    const clockInAt = (attendance.data()?.clockInAt as Timestamp).toDate();
    const durationSeconds = secondsBetween(clockInAt, now);

    // Finish list: every planned task must be marked done or not done. Sessions from before this
    // feature have no list and are not asked for one.
    const planned = (Array.isArray(attendance.data()?.tasks) ? attendance.data()?.tasks : []) as { text: string }[];
    if (input.done.length !== planned.length) throw new ApiError(400, "Mark every task on today's list as done or not done.");
    const tasks = planned.map((t, i) => ({ text: String(t.text), done: input.done[i] }));
    if (tasks.some((t) => !t.done) && input.note.length < 3) {
      throw new ApiError(400, "Some tasks are not done. Write a short note for the admin saying why.");
    }

    tx.update(attendanceRef, {
      clockOutAt: Timestamp.fromDate(now),
      durationSeconds,
      status: "COMPLETED",
      tasks,
      extraWork: input.extra,
      endNote: input.note,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.delete(activeRef);
    tx.set(db.collection("attendanceEvents").doc(), {
      attendanceId: attendanceRef.id,
      employeeId: worker.employeeId,
      eventType: "CLOCK_OUT",
      oldValue: { status: "WORKING" },
      newValue: { clockOutAt: now.toISOString(), durationSeconds },
      performedBy: worker.uid,
      reason: null,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Open session (if any), seconds already completed today, and the server's current time. */
export async function getTodayState(uid: string) {
  await settleStaleSession(uid);
  const db = adminDb();
  const now = new Date();

  const [activeSnap, todaySnap] = await Promise.all([
    db.collection("activeSessions").doc(uid).get(),
    db.collection("attendance").where("uid", "==", uid).where("dateKey", "==", istDateKey(now)).get(),
  ]);

  let active: SessionRow | null = null;
  if (activeSnap.exists) {
    const a = await db.collection("attendance").doc(String(activeSnap.data()?.attendanceId)).get();
    if (a.exists) active = toRow(a.id, a.data() ?? {});
  }

  const completedSeconds = todaySnap.docs.reduce((sum, d) => {
    const x = d.data();
    return x.status === "COMPLETED" && typeof x.durationSeconds === "number" ? sum + x.durationSeconds : sum;
  }, 0);

  return { active, completedSeconds, serverNow: now.toISOString() };
}

/** Newest sessions first. Needs the uid + clockInAt composite index (see README). */
export async function listSessions(uid: string, limit: number): Promise<{ rows: SessionRow[]; indexMissing: boolean }> {
  try {
    const snap = await adminDb()
      .collection("attendance")
      .where("uid", "==", uid)
      .orderBy("clockInAt", "desc")
      .limit(limit)
      .get();
    return { rows: snap.docs.map((d) => toRow(d.id, d.data())), indexMissing: false };
  } catch (e) {
    const err = e as { code?: number; message?: string };
    if (err.code === 9 || err.message?.includes("FAILED_PRECONDITION")) {
      return { rows: [], indexMissing: true };
    }
    throw e;
  }
}
