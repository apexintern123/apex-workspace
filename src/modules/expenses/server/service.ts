import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { istDateKey, shiftDateKey } from "@/lib/time";
import type { CreateExpenseInput } from "@/lib/validation/expenses";
import { notificationData } from "@/modules/notifications/server/data";
import { formatInr, monthRange } from "@/modules/payroll/month";
import { initialHrFields, readHr } from "@/modules/requests/server/review";
import type { Role } from "@/types";
import type { ExpenseRow, ExpenseStatus } from "../types";

const MAX_PENDING_PER_PERSON = 20;
const MAX_DAYS_BACK = 120;
const col = () => adminDb().collection("expenses");

function toRow(id: string, x: DocumentData): ExpenseRow {
  return {
    id,
    uid: String(x.uid ?? ""),
    employeeId: String(x.employeeId ?? ""),
    name: String(x.employeeNameSnapshot ?? ""),
    amount: typeof x.amount === "number" ? x.amount : 0,
    date: String(x.date ?? ""),
    category: String(x.category ?? ""),
    note: String(x.note ?? ""),
    status: (["pending", "approved", "rejected", "withdrawn"].includes(x.status) ? x.status : "pending") as ExpenseStatus,
    createdAt: tsToIso(x.createdAt),
    decidedAt: tsToIso(x.decidedAt),
    decisionNote: String(x.decisionNote ?? ""),
    payrollMonth: typeof x.payrollMonth === "string" ? x.payrollMonth : null,
    hr: readHr(x),
  };
}

const newestFirst = (a: ExpenseRow, b: ExpenseRow) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");

/** Employees and HR submit their own claims. */
export async function createExpense(uid: string, input: CreateExpenseInput) {
  const today = istDateKey(new Date());
  if (input.date > today) throw new ApiError(400, "The expense date can't be in the future.");
  if (input.date < shiftDateKey(today, -MAX_DAYS_BACK)) throw new ApiError(400, `Claims can go back ${MAX_DAYS_BACK} days at most.`);

  const user = await adminDb().collection("users").doc(uid).get();
  if (!user.exists) throw new ApiError(404, "Account not found.");
  const mine = await col().where("uid", "==", uid).limit(300).get();
  if (mine.docs.filter((d) => d.data().status === "pending").length >= MAX_PENDING_PER_PERSON) {
    throw new ApiError(429, "You have too many claims waiting. Wait for some to be reviewed.");
  }

  await col().add({
    uid,
    employeeId: String(user.data()?.employeeId ?? ""),
    employeeNameSnapshot: String(user.data()?.name ?? ""),
    amount: Math.round(input.amount * 100) / 100,
    date: input.date,
    category: input.category,
    note: input.note,
    status: "pending",
    ...initialHrFields(user.data()?.role as Role),
    payrollMonth: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function listMyExpenses(uid: string): Promise<ExpenseRow[]> {
  const snap = await col().where("uid", "==", uid).limit(200).get();
  return snap.docs.map((d) => toRow(d.id, d.data())).sort(newestFirst);
}

export async function withdrawExpense(uid: string, id: string) {
  const ref = col().doc(id);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.uid !== uid) throw new ApiError(404, "Claim not found.");
    if (snap.data()?.status !== "pending") throw new ApiError(409, "Only a waiting claim can be withdrawn.");
    tx.update(ref, { status: "withdrawn", updatedAt: FieldValue.serverTimestamp() });
  });
}

/** Administrators only (the route checks). */
export async function listPendingExpenses(): Promise<ExpenseRow[]> {
  const snap = await col().where("status", "==", "pending").limit(300).get();
  return snap.docs.map((d) => toRow(d.id, d.data())).sort((a, b) => newestFirst(b, a));
}

export async function listRecentDecidedExpenses(limit = 15): Promise<ExpenseRow[]> {
  const snap = await col().where("status", "in", ["approved", "rejected"]).limit(300).get();
  return snap.docs
    .map((d) => toRow(d.id, d.data()))
    .sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""))
    .slice(0, limit);
}

export async function countPendingExpenses(): Promise<number> {
  const snap = await col().where("status", "==", "pending").count().get();
  return snap.data().count;
}

/** Approving adds the amount to the payroll of the month it is approved in. */
export async function decideExpense(adminUid: string, id: string, decision: "approve" | "reject", note?: string) {
  const db = adminDb();
  const ref = col().doc(id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Claim not found.");
    const x = snap.data() ?? {};
    if (x.status !== "pending") throw new ApiError(409, "This claim was already decided or withdrawn.");
    const approved = decision === "approve";
    tx.update(ref, {
      status: approved ? "approved" : "rejected",
      decidedBy: adminUid,
      decidedAt: FieldValue.serverTimestamp(),
      decisionNote: note ?? "",
      payrollMonth: approved ? istDateKey(new Date()).slice(0, 7) : null,
      updatedAt: FieldValue.serverTimestamp(),
    });
    const month = istDateKey(new Date()).slice(0, 7);
    tx.set(
      db.collection("notifications").doc(),
      notificationData(
        String(x.uid ?? ""),
        approved
          ? `Your expense claim of ${formatInr(Number(x.amount))} was approved. It will be paid with the ${monthRange(month).label} payroll.`
          : `Your expense claim of ${formatInr(Number(x.amount))} was rejected.${note ? ` Reason: ${note}` : ""}`,
        "/dashboard/requests?tab=expense",
      ),
    );
    tx.set(db.collection("auditLogs").doc(), {
      action: approved ? "EXPENSE_APPROVED" : "EXPENSE_REJECTED",
      targetUid: String(x.uid ?? ""),
      performedBy: adminUid,
      detail: { employeeId: String(x.employeeId ?? ""), amount: x.amount, expenseId: id },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Approved claims paid with a payroll month, summed per person. */
export async function reimbursementsForMonth(month: string): Promise<Map<string, number>> {
  const snap = await col().where("payrollMonth", "==", month).get();
  const totals = new Map<string, number>();
  for (const d of snap.docs) {
    const x = d.data();
    if (x.status !== "approved" || typeof x.amount !== "number") continue;
    totals.set(String(x.uid), Math.round(((totals.get(String(x.uid)) ?? 0) + x.amount) * 100) / 100);
  }
  return totals;
}
