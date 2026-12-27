import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { daysInRange, istDateKey, shiftDateKey } from "@/lib/time";
import type { CreateLeaveInput } from "@/lib/validation/leave";
import type { LeaveInput } from "@/modules/reports/types";
import { notificationData } from "@/modules/notifications/server/data";
import { formatDateKey } from "@/lib/time";
import { initialHrFields, readHr } from "@/modules/requests/server/review";
import type { Role } from "@/types";
import type { LeaveRow, LeaveStatus } from "../types";

const MAX_DAYS_PER_REQUEST = 31;
const MAX_DAYS_BACK = 7;
const MAX_PENDING_PER_PERSON = 10;
const col = () => adminDb().collection("leaves");

function toRow(id: string, x: DocumentData): LeaveRow {
  const from = String(x.from ?? "");
  const to = String(x.to ?? "");
  return {
    id,
    uid: String(x.uid ?? ""),
    employeeId: String(x.employeeId ?? ""),
    name: String(x.employeeNameSnapshot ?? ""),
    from,
    to,
    days: from && to ? daysInRange(from, to) : 0,
    reason: String(x.reason ?? ""),
    status: (["pending", "approved", "rejected", "withdrawn"].includes(x.status) ? x.status : "pending") as LeaveStatus,
    paid: typeof x.paid === "boolean" ? x.paid : null,
    createdAt: tsToIso(x.createdAt),
    decidedAt: tsToIso(x.decidedAt),
    decisionNote: String(x.decisionNote ?? ""),
    hr: readHr(x),
  };
}

const newestFirst = (a: LeaveRow, b: LeaveRow) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");

/** Employees and HR ask for their own leave. */
export async function createLeave(uid: string, input: CreateLeaveInput) {
  const today = istDateKey(new Date());
  if (input.to < input.from) throw new ApiError(400, "The last day can't be before the first day.");
  if (input.from < shiftDateKey(today, -MAX_DAYS_BACK)) throw new ApiError(400, `Leave can start ${MAX_DAYS_BACK} days back at most.`);
  if (daysInRange(input.from, input.to) > MAX_DAYS_PER_REQUEST) throw new ApiError(400, `Ask for at most ${MAX_DAYS_PER_REQUEST} days at a time.`);

  const user = await adminDb().collection("users").doc(uid).get();
  if (!user.exists) throw new ApiError(404, "Account not found.");
  const mine = (await col().where("uid", "==", uid).limit(300).get()).docs.map((d) => d.data());
  const live = mine.filter((x) => x.status === "pending" || x.status === "approved");
  if (live.some((x) => x.from <= input.to && x.to >= input.from)) {
    throw new ApiError(409, "You already have leave waiting or approved on some of these days.");
  }
  if (live.filter((x) => x.status === "pending").length >= MAX_PENDING_PER_PERSON) {
    throw new ApiError(429, "You have too many requests waiting. Wait for some to be reviewed.");
  }

  await col().add({
    uid,
    employeeId: String(user.data()?.employeeId ?? ""),
    employeeNameSnapshot: String(user.data()?.name ?? ""),
    from: input.from,
    to: input.to,
    reason: input.reason,
    status: "pending",
    ...initialHrFields(user.data()?.role as Role),
    paid: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function listMyLeaves(uid: string): Promise<LeaveRow[]> {
  const snap = await col().where("uid", "==", uid).limit(200).get();
  return snap.docs.map((d) => toRow(d.id, d.data())).sort(newestFirst);
}

export async function withdrawLeave(uid: string, id: string) {
  const ref = col().doc(id);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.uid !== uid) throw new ApiError(404, "Request not found.");
    if (snap.data()?.status !== "pending") throw new ApiError(409, "Only a waiting request can be withdrawn.");
    tx.update(ref, { status: "withdrawn", updatedAt: FieldValue.serverTimestamp() });
  });
}

/** Administrators only (the route checks). */
export async function listPendingLeaves(): Promise<LeaveRow[]> {
  const snap = await col().where("status", "==", "pending").limit(300).get();
  return snap.docs.map((d) => toRow(d.id, d.data())).sort((a, b) => newestFirst(b, a));
}

export async function listRecentDecidedLeaves(limit = 15): Promise<LeaveRow[]> {
  const snap = await col().where("status", "in", ["approved", "rejected"]).limit(300).get();
  return snap.docs
    .map((d) => toRow(d.id, d.data()))
    .sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""))
    .slice(0, limit);
}

export async function countPendingLeaves(): Promise<number> {
  const snap = await col().where("status", "==", "pending").count().get();
  return snap.data().count;
}

export async function decideLeave(adminUid: string, id: string, decision: "approve" | "reject", paid: boolean, note?: string) {
  const db = adminDb();
  const ref = col().doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Request not found.");
    const x = snap.data() ?? {};
    if (x.status !== "pending") throw new ApiError(409, "This request was already decided or withdrawn.");
    const approved = decision === "approve";
    tx.update(ref, {
      status: approved ? "approved" : "rejected",
      paid: approved ? paid : null,
      decidedBy: adminUid,
      decidedAt: FieldValue.serverTimestamp(),
      decisionNote: note ?? "",
      updatedAt: FieldValue.serverTimestamp(),
    });
    const dates = x.from === x.to ? formatDateKey(String(x.from)) : `${formatDateKey(String(x.from))} to ${formatDateKey(String(x.to))}`;
    tx.set(
      db.collection("notifications").doc(),
      notificationData(
        String(x.uid ?? ""),
        approved ? `Your leave for ${dates} was approved as ${paid ? "paid" : "unpaid"} leave.` : `Your leave for ${dates} was rejected.${note ? ` Reason: ${note}` : ""}`,
        "/dashboard/requests?tab=leave",
      ),
    );
    tx.set(db.collection("auditLogs").doc(), {
      action: approved ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
      targetUid: String(x.uid ?? ""),
      performedBy: adminUid,
      detail: { employeeId: String(x.employeeId ?? ""), from: x.from, to: x.to, paid: approved ? paid : null, leaveId: id },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Approved leave that touches a date range, for reports and payroll. */
export async function approvedLeavesInRange(from: string, to: string, uid?: string): Promise<LeaveInput[]> {
  const snap = await col().where("status", "==", "approved").limit(2000).get();
  return snap.docs
    .map((d) => d.data())
    .filter((x) => (!uid || x.uid === uid) && String(x.from) <= to && String(x.to) >= from)
    .map((x) => ({ uid: String(x.uid), from: String(x.from), to: String(x.to), paid: x.paid === true }));
}

/** People on approved leave today. */
export async function onLeaveToday(today: string): Promise<Set<string>> {
  return new Set((await approvedLeavesInRange(today, today)).map((l) => l.uid));
}
