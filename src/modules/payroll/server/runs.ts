import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { istDateKey } from "@/lib/time";
import type { PayrollRow } from "../compute";
import { monthRange } from "../month";
import type { PaidInfo, PayMode, PayrollRun } from "../runs";

const col = () => adminDb().collection("payrollRuns");

function toRun(x: DocumentData): PayrollRun {
  return {
    month: String(x.month),
    closedAt: tsToIso(x.closedAt),
    closedByName: String(x.closedByName ?? ""),
    rows: Array.isArray(x.rows) ? (x.rows as PayrollRow[]) : [],
    paid: (x.paid ?? {}) as Record<string, PaidInfo>,
    emailed: (x.emailed ?? {}) as Record<string, string>,
  };
}

export async function getRun(month: string): Promise<PayrollRun | null> {
  const snap = await col().doc(month).get();
  return snap.exists ? toRun(snap.data() ?? {}) : null;
}

/** Months that are closed, newest first (for the employee's slip list). */
export async function listClosedMonths(): Promise<string[]> {
  const snap = await col().select("month").get();
  return snap.docs.map((d) => d.id).sort().reverse();
}

/** Closed months that include this person, newest first, for their slip list. */
export async function listMySlips(uid: string): Promise<{ month: string; label: string; net: number; paid: PaidInfo | null }[]> {
  const snap = await col().get();
  return snap.docs
    .map((d) => toRun(d.data()))
    .flatMap((run) => {
      const row = run.rows.find((r) => r.uid === uid);
      return row ? [{ month: run.month, label: monthRange(run.month).label, net: row.net, paid: run.paid[uid] ?? null }] : [];
    })
    .sort((a, b) => b.month.localeCompare(a.month));
}

/** Freezes the month. Only after it has ended, and only when nobody is missing a salary. Admin or HR. */
export async function closeMonth(actor: { uid: string; name: string }, month: string, rows: PayrollRow[]) {
  if (monthRange(month).to >= istDateKey(new Date())) throw new ApiError(400, "This month isn't over yet. Close it after the last day.");
  const missing = rows.filter((r) => r.active && r.salary === null && !r.flexible);
  if (missing.length > 0) throw new ApiError(400, `${missing.length} ${missing.length === 1 ? "person has" : "people have"} no salary set (${missing.map((m) => m.name).slice(0, 3).join(", ")}). Set it first.`);

  const ref = col().doc(month);
  const db = adminDb();
  await db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) throw new ApiError(409, "This month is already closed.");
    tx.set(ref, { month, rows, paid: {}, closedBy: actor.uid, closedByName: actor.name, closedAt: FieldValue.serverTimestamp() });
    tx.set(db.collection("auditLogs").doc(), {
      action: "PAYROLL_CLOSED",
      targetUid: null,
      performedBy: actor.uid,
      detail: { month, people: rows.length },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Administrators only. Throws the frozen figures away, so the month is calculated live again. */
export async function reopenMonth(actor: { uid: string }, month: string) {
  const ref = col().doc(month);
  const db = adminDb();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "This month isn't closed.");
    tx.delete(ref);
    tx.set(db.collection("auditLogs").doc(), {
      action: "PAYROLL_REOPENED",
      targetUid: null,
      performedBy: actor.uid,
      detail: { month, hadPaidMarks: Object.keys(snap.data()?.paid ?? {}).length },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Records the payment date and mode for one person, or for everyone with pay due who isn't marked yet. */
export async function markPaid(actor: { uid: string; name: string }, month: string, date: string, mode: PayMode, uid?: string) {
  const db = adminDb();
  const ref = col().doc(month);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(400, "Close the month first, then mark it as paid.");
    const run = toRun(snap.data() ?? {});
    const info: PaidInfo = { date, mode, byName: actor.name };
    const targets = uid ? run.rows.filter((r) => r.uid === uid) : run.rows.filter((r) => r.net > 0 && !run.paid[r.uid]);
    if (targets.length === 0) throw new ApiError(uid ? 404 : 409, uid ? "That person isn't in this month." : "Everyone is already marked as paid.");
    const updates: Record<string, unknown> = {};
    for (const t of targets) updates[`paid.${t.uid}`] = info;
    tx.update(ref, updates);
    tx.set(db.collection("auditLogs").doc(), {
      action: "PAYROLL_MARKED_PAID",
      targetUid: uid ?? null,
      performedBy: actor.uid,
      detail: { month, date, mode, people: targets.length },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}
