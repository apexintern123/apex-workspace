import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { formatDateKey, istDateKey } from "@/lib/time";
import type { CreateAdvanceInput } from "@/lib/validation/advances";
import { notificationData } from "@/modules/notifications/server/data";
import { formatInr, monthRange } from "@/modules/payroll/month";
import { initialHrFields, readHr } from "@/modules/requests/server/review";
import type { Role } from "@/types";
import { advanceEligibleFrom, deductionMonth, maxAdvance } from "../rules";
import type { AdvanceRow, AdvanceStatus } from "../types";

const col = () => adminDb().collection("advances");

function toRow(id: string, x: DocumentData): AdvanceRow {
  return {
    id,
    uid: String(x.uid ?? ""),
    employeeId: String(x.employeeId ?? ""),
    name: String(x.employeeNameSnapshot ?? ""),
    amount: typeof x.amount === "number" ? x.amount : 0,
    reason: String(x.reason ?? ""),
    status: (["pending", "approved", "rejected", "withdrawn"].includes(x.status) ? x.status : "pending") as AdvanceStatus,
    createdAt: tsToIso(x.createdAt),
    decidedAt: tsToIso(x.decidedAt),
    decisionNote: String(x.decisionNote ?? ""),
    payrollMonth: typeof x.payrollMonth === "string" ? x.payrollMonth : null,
    hr: readHr(x),
  };
}

const newestFirst = (a: AdvanceRow, b: AdvanceRow) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");

/** What this person may ask for right now, shown on their form. */
export async function advanceEligibility(uid: string): Promise<{ ok: boolean; reason: string; max: number; eligibleFrom: string | null }> {
  const user = await adminDb().collection("users").doc(uid).get();
  const x = user.data() ?? {};
  const joining = typeof x.joiningDate === "string" ? x.joiningDate : "";
  const salary = typeof x.monthlySalary === "number" && x.monthlySalary > 0 ? x.monthlySalary : null;
  const today = istDateKey(new Date());
  const from = joining ? advanceEligibleFrom(joining) : null;
  const max = salary ? maxAdvance(salary) : 0;
  // People already on the team when the rule started (flag set once, 2026-12-27) can ask right away.
  const early = x.advanceOpenFromStart === true;
  if (!early && (!from || today < from)) return { ok: false, reason: from ? `Advances open after 3 months with the company, from ${formatDateKey(from)}.` : "Your joining date is missing. Ask HR.", max, eligibleFrom: from };
  if (!salary) return { ok: false, reason: "Your salary isn't set yet. Ask an administrator.", max, eligibleFrom: from };
  const mine = (await col().where("uid", "==", uid).limit(200).get()).docs.map((d) => d.data());
  const thisMonth = today.slice(0, 7);
  if (mine.some((a) => a.status === "pending")) return { ok: false, reason: "You already have an advance waiting for approval.", max, eligibleFrom: from };
  if (mine.some((a) => a.status === "approved" && typeof a.payrollMonth === "string" && a.payrollMonth >= thisMonth)) {
    return { ok: false, reason: "Your last advance hasn't been cut from salary yet. Ask again after that payroll.", max, eligibleFrom: from };
  }
  return { ok: true, reason: "", max, eligibleFrom: from };
}

export async function createAdvance(uid: string, input: CreateAdvanceInput) {
  const check = await advanceEligibility(uid);
  if (!check.ok) throw new ApiError(400, check.reason);
  if (input.amount > check.max) throw new ApiError(400, `You can ask for up to ${formatInr(check.max)}.`);
  const user = await adminDb().collection("users").doc(uid).get();
  await col().add({
    uid,
    employeeId: String(user.data()?.employeeId ?? ""),
    employeeNameSnapshot: String(user.data()?.name ?? ""),
    amount: Math.round(input.amount * 100) / 100,
    reason: input.reason,
    status: "pending",
    ...initialHrFields(user.data()?.role as Role),
    payrollMonth: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function listMyAdvances(uid: string): Promise<AdvanceRow[]> {
  const snap = await col().where("uid", "==", uid).limit(200).get();
  return snap.docs.map((d) => toRow(d.id, d.data())).sort(newestFirst);
}

export async function withdrawAdvance(uid: string, id: string) {
  const ref = col().doc(id);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.uid !== uid) throw new ApiError(404, "Request not found.");
    if (snap.data()?.status !== "pending") throw new ApiError(409, "Only a waiting request can be withdrawn.");
    tx.update(ref, { status: "withdrawn", updatedAt: FieldValue.serverTimestamp() });
  });
}

export async function listPendingAdvances(): Promise<AdvanceRow[]> {
  const snap = await col().where("status", "==", "pending").limit(300).get();
  return snap.docs.map((d) => toRow(d.id, d.data())).sort((a, b) => newestFirst(b, a));
}

export async function listRecentDecidedAdvances(limit = 15): Promise<AdvanceRow[]> {
  const snap = await col().where("status", "in", ["approved", "rejected"]).limit(300).get();
  return snap.docs
    .map((d) => toRow(d.id, d.data()))
    .sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""))
    .slice(0, limit);
}

export async function countPendingAdvances(): Promise<number> {
  const snap = await col().where("status", "==", "pending").count().get();
  return snap.data().count;
}

/** Administrators only. Approving cuts the amount from next month's payroll. */
export async function decideAdvance(adminUid: string, id: string, decision: "approve" | "reject", note?: string) {
  const db = adminDb();
  const ref = col().doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Request not found.");
    const x = snap.data() ?? {};
    if (x.status !== "pending") throw new ApiError(409, "This request was already decided or withdrawn.");
    const approved = decision === "approve";
    const month = deductionMonth(istDateKey(new Date()));
    tx.update(ref, {
      status: approved ? "approved" : "rejected",
      decidedBy: adminUid,
      decidedAt: FieldValue.serverTimestamp(),
      decisionNote: note ?? "",
      payrollMonth: approved ? month : null,
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(
      db.collection("notifications").doc(),
      notificationData(
        String(x.uid ?? ""),
        approved
          ? `Your advance of ${formatInr(Number(x.amount))} was approved. It will be cut from the ${monthRange(month).label} salary.`
          : `Your advance of ${formatInr(Number(x.amount))} was rejected.${note ? ` Reason: ${note}` : ""}`,
        "/dashboard/requests?tab=advance",
      ),
    );
    tx.set(db.collection("auditLogs").doc(), {
      action: approved ? "ADVANCE_APPROVED" : "ADVANCE_REJECTED",
      targetUid: String(x.uid ?? ""),
      performedBy: adminUid,
      detail: { employeeId: String(x.employeeId ?? ""), amount: x.amount, advanceId: id },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Approved advances cut from this payroll month, summed per person. */
export async function advanceDeductionsForMonth(month: string): Promise<Map<string, number>> {
  const snap = await col().where("payrollMonth", "==", month).get();
  const totals = new Map<string, number>();
  for (const d of snap.docs) {
    const x = d.data();
    if (x.status !== "approved" || typeof x.amount !== "number") continue;
    totals.set(String(x.uid), Math.round(((totals.get(String(x.uid)) ?? 0) + x.amount) * 100) / 100);
  }
  return totals;
}
