import "server-only";
import { FieldValue, Timestamp, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { formatDateKey, istDateKey, istLocalToDate, secondsBetween } from "@/lib/time";
import type { CreateCorrectionInput } from "@/lib/validation/corrections";
import { notificationData } from "@/modules/notifications/server/data";
import type { Role } from "@/types";
import type { CorrectionRow, CorrectionStatus } from "../types";

const col = () => adminDb().collection("corrections");

function toRow(id: string, x: DocumentData): CorrectionRow {
  return {
    id,
    uid: String(x.uid ?? ""),
    employeeId: String(x.employeeId ?? ""),
    name: String(x.employeeNameSnapshot ?? ""),
    attendanceId: String(x.attendanceId ?? ""),
    dateKey: String(x.dateKey ?? ""),
    clockIn: tsToIso(x.clockInAt) ?? "",
    clockOut: tsToIso(x.requestedClockOutAt) ?? "",
    note: String(x.note ?? ""),
    status: (["pending", "approved", "rejected", "withdrawn"].includes(x.status) ? x.status : "pending") as CorrectionStatus,
    createdAt: tsToIso(x.createdAt),
    decisionNote: String(x.decisionNote ?? ""),
  };
}
const newestFirst = (a: CorrectionRow, b: CorrectionRow) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");

/** This person's forgotten clock-outs that still have no clock-out time, by session id. */
export async function listMissedToFix(uid: string): Promise<{ id: string; dateKey: string }[]> {
  const snap = await adminDb().collection("attendance").where("uid", "==", uid).where("missedClockOut", "==", true).limit(200).get();
  return snap.docs.filter((d) => !d.data().clockOutAt).map((d) => ({ id: d.id, dateKey: String(d.data().dateKey ?? "") }));
}

/** Employee or HR says when they really left. Only for their own forgotten clock-outs. */
export async function createCorrection(uid: string, input: CreateCorrectionInput) {
  const db = adminDb();
  const attRef = db.collection("attendance").doc(input.attendanceId);
  const att = await attRef.get();
  const x = att.data();
  if (!att.exists || !x || x.uid !== uid) throw new ApiError(404, "That day was not found.");
  const missed = x.missedClockOut === true && !x.clockOutAt;
  if (!missed) throw new ApiError(400, "This day doesn't need a clock-out correction.");

  const clockIn = (x.clockInAt as Timestamp).toDate();
  const dateKey = istDateKey(clockIn);
  const out = istLocalToDate(`${dateKey}T${input.clockOut}`);
  if (!out || out <= clockIn) throw new ApiError(400, "The clock-out time must be after you clocked in.");
  if (secondsBetween(clockIn, out) > 24 * 3600) throw new ApiError(400, "That is longer than 24 hours.");

  const mine = (await col().where("uid", "==", uid).limit(200).get()).docs.map((d) => d.data());
  if (mine.some((c) => c.attendanceId === input.attendanceId && c.status === "pending")) {
    throw new ApiError(409, "You already sent a correction for this day.");
  }
  const user = await db.collection("users").doc(uid).get();
  await col().add({
    uid,
    employeeId: String(user.data()?.employeeId ?? ""),
    employeeNameSnapshot: String(user.data()?.name ?? ""),
    requesterRole: String(user.data()?.role ?? ""),
    attendanceId: input.attendanceId,
    dateKey,
    clockInAt: x.clockInAt,
    requestedClockOutAt: Timestamp.fromDate(out),
    note: input.note,
    status: "pending",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function listMyCorrections(uid: string): Promise<CorrectionRow[]> {
  const snap = await col().where("uid", "==", uid).limit(100).get();
  return snap.docs.map((d) => toRow(d.id, d.data())).sort(newestFirst);
}

export async function withdrawCorrection(uid: string, id: string) {
  const ref = col().doc(id);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.uid !== uid) throw new ApiError(404, "Request not found.");
    if (snap.data()?.status !== "pending") throw new ApiError(409, "Only a waiting request can be withdrawn.");
    tx.update(ref, { status: "withdrawn", updatedAt: FieldValue.serverTimestamp() });
  });
}

/** HR sees everyone's except their own (an admin handles those); admins see all. */
export async function listPendingCorrections(viewer: { uid: string; role: Role }): Promise<CorrectionRow[]> {
  const snap = await col().where("status", "==", "pending").limit(300).get();
  return snap.docs
    .filter((d) => viewer.role === "admin" || d.data().uid !== viewer.uid)
    .map((d) => toRow(d.id, d.data()))
    .sort((a, b) => newestFirst(b, a));
}

export async function countPendingCorrections(viewer: { uid: string; role: Role }): Promise<number> {
  return (await listPendingCorrections(viewer)).length;
}

export async function decideCorrection(actor: { uid: string; role: Role }, id: string, decision: "approve" | "reject", note: string, waive: boolean) {
  const db = adminDb();
  const ref = col().doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Request not found.");
    const c = snap.data() ?? {};
    if (c.status !== "pending") throw new ApiError(409, "This request was already decided or withdrawn.");
    if (actor.role !== "admin" && c.uid === actor.uid) throw new ApiError(403, "An admin decides on your own correction.");
    const attRef = db.collection("attendance").doc(String(c.attendanceId));
    const att = await tx.get(attRef);
    const approved = decision === "approve";

    if (approved) {
      if (!att.exists || att.data()?.clockOutAt) throw new ApiError(409, "That day was already corrected.");
      const clockIn = (att.data()?.clockInAt as Timestamp).toDate();
      const out = (c.requestedClockOutAt as Timestamp).toDate();
      tx.update(attRef, {
        clockOutAt: c.requestedClockOutAt,
        durationSeconds: secondsBetween(clockIn, out),
        status: "COMPLETED",
        edited: true,
        missedClockOut: true,
        ...(waive ? { penaltyWaived: true, penaltyWaivedReason: note, penaltyWaivedBy: actor.uid } : {}),
        lastEditedBy: actor.uid,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection("attendanceEvents").doc(), {
        attendanceId: attRef.id,
        employeeId: String(c.employeeId ?? ""),
        eventType: "CORRECTION_APPROVED",
        oldValue: { clockOutAt: null },
        newValue: { clockOutAt: out.toISOString(), waived: waive },
        performedBy: actor.uid,
        reason: String(c.note ?? ""),
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    tx.update(ref, {
      status: approved ? "approved" : "rejected",
      decidedBy: actor.uid,
      decidedAt: FieldValue.serverTimestamp(),
      decisionNote: note,
      updatedAt: FieldValue.serverTimestamp(),
    });
    const day = formatDateKey(String(c.dateKey));
    tx.set(
      db.collection("notifications").doc(),
      notificationData(
        String(c.uid ?? ""),
        approved
          ? `Your clock-out correction for ${day} was approved.${waive ? " The penalty was waived." : ""}`
          : `Your clock-out correction for ${day} was rejected.${note ? ` Reason: ${note}` : ""}`,
        "/dashboard",
      ),
    );
    tx.set(db.collection("auditLogs").doc(), {
      action: approved ? "CORRECTION_APPROVED" : "CORRECTION_REJECTED",
      targetUid: String(c.uid ?? ""),
      performedBy: actor.uid,
      detail: { employeeId: String(c.employeeId ?? ""), correctionId: id, waived: approved && waive },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** HR or an admin waives the penalty for one forgotten clock-out, with a reason. */
export async function waivePenalty(actor: { uid: string; role: Role }, attendanceId: string, reason: string) {
  const db = adminDb();
  const ref = db.collection("attendance").doc(attendanceId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const x = snap.data();
    if (!snap.exists || !x) throw new ApiError(404, "Attendance record not found.");
    if (x.missedClockOut !== true) throw new ApiError(400, "That day has no forgotten clock-out.");
    if (actor.role !== "admin" && x.uid === actor.uid) throw new ApiError(403, "An admin waives penalties on your own days.");
    tx.update(ref, { penaltyWaived: true, penaltyWaivedReason: reason, penaltyWaivedBy: actor.uid, updatedAt: FieldValue.serverTimestamp() });
    tx.set(db.collection("auditLogs").doc(), {
      action: "MISSED_CLOCKOUT_WAIVED",
      targetUid: String(x.uid ?? ""),
      performedBy: actor.uid,
      detail: { employeeId: String(x.employeeId ?? ""), attendanceId, dateKey: String(x.dateKey ?? "") },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}
