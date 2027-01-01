import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { istDateKey } from "@/lib/time";
import { formatEmployeeId } from "@/lib/employee-id";
import type { ApproveInput, UpdateEmployeeInput } from "@/lib/validation/employees";
import { parseRole, type EmploymentStatus, type Role } from "@/types";
import type { EmployeeDetail, EmployeeRow, PendingRow } from "../types";
import { countSubmitted, deleteOnboarding, statusByUid } from "@/modules/onboarding/server/service";

/**
 * Admins can edit anyone. HR can edit employees and other HR, but not admins and not themselves
 * (so nobody sets their own pay or hours).
 */
export async function assertCanEdit(actor: { uid: string; role: Role }, targetUid: string) {
  if (actor.role === "admin") return;
  if (targetUid === actor.uid) throw new ApiError(403, "Ask an admin to change your own details.");
  const snap = await adminDb().collection("users").doc(targetUid).get();
  if (!snap.exists || snap.data()?.role === "admin") throw new ApiError(404, "Employee not found.");
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

export async function listPending(): Promise<PendingRow[]> {
  const snap = await adminDb().collection("pendingRequests").orderBy("requestedAt", "desc").get();
  const status = await statusByUid(snap.docs.map((d) => d.id));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      uid: d.id,
      name: str(x.name) || str(x.email),
      email: str(x.email),
      requestedAt: tsToIso(x.requestedAt),
      onboarding: status.get(d.id) ?? "in_progress",
    };
  });
}

export async function listEmployees(): Promise<EmployeeRow[]> {
  const snap = await adminDb().collection("users").orderBy("createdAt", "desc").get();
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      uid: d.id,
      name: str(x.name),
      email: str(x.email),
      employeeId: str(x.employeeId),
      role: parseRole(x.role),
      employmentStatus: (x.employmentStatus === "active" ? "active" : "inactive") as EmploymentStatus,
      joiningDate: str(x.joiningDate),
      department: str(x.department),
      designation: str(x.designation),
    };
  });
}

export async function countOverview() {
  const db = adminDb();
  const [total, active, pending] = await Promise.all([
    db.collection("users").count().get(),
    db.collection("users").where("employmentStatus", "==", "active").count().get(),
    countSubmitted(),
  ]);
  return {
    totalEmployees: total.data().count,
    activeEmployees: active.data().count,
    pendingRequests: pending,
  };
}

export async function approveRequest(adminUid: string, uid: string, input: ApproveInput): Promise<string> {
  const db = adminDb();
  const pendingRef = db.collection("pendingRequests").doc(uid);
  const userRef = db.collection("users").doc(uid);
  // Separate counters: administrators count up from ADMIN-001, everyone else from EMP-001.
  const counterRef = db.collection("counters").doc(input.role === "admin" ? "adminId" : "employeeId");
  const onboardingRef = db.collection("onboarding").doc(uid);

  const employeeId = await db.runTransaction(async (tx) => {
    const [pending, existing, counter, onboarding] = await Promise.all([
      tx.get(pendingRef),
      tx.get(userRef),
      tx.get(counterRef),
      tx.get(onboardingRef),
    ]);
    if (!pending.exists) throw new ApiError(404, "This request no longer exists.");
    if (existing.exists) throw new ApiError(409, "This person is already an employee.");
    if (onboarding.data()?.status !== "submitted") {
      throw new ApiError(409, "This person hasn't finished onboarding yet. Approve once they have sent everything.");
    }
    const details = (onboarding.data()?.details ?? null) as Record<string, string> | null;

    // Next number in approval order. Skip any ID that is somehow already taken.
    let n = Number(counter.data()?.next) || 1;
    let idRef = db.collection("employeeIds").doc(formatEmployeeId(n, input.role));
    for (let tries = 0; tries < 50 && (await tx.get(idRef)).exists; tries++) {
      n += 1;
      idRef = db.collection("employeeIds").doc(formatEmployeeId(n, input.role));
    }
    if ((await tx.get(idRef)).exists) throw new ApiError(409, "Could not assign an employee ID. Try again.");
    const employeeId = formatEmployeeId(n, input.role);

    const p = pending.data() ?? {};
    tx.set(userRef, {
      uid,
      employeeId,
      name: str(details?.fullName) || str(p.name) || str(p.email),
      email: str(p.email),
      phone: str(details?.phone),
      onboardingDetails: details,
      role: input.role,
      department: input.department,
      designation: input.designation,
      joiningDate: istDateKey(new Date()),
      employmentStatus: "active",
      hourlyRate: null,
      monthlySalary: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(idRef, { uid });
    tx.set(counterRef, { next: n + 1 });
    tx.delete(pendingRef);
    tx.update(onboardingRef, { status: "approved", approvedAt: FieldValue.serverTimestamp() });
    tx.set(db.collection("auditLogs").doc(), {
      action: "REQUEST_APPROVED",
      targetUid: uid,
      performedBy: adminUid,
      detail: { role: input.role, employeeId, department: input.department, designation: input.designation },
      createdAt: FieldValue.serverTimestamp(),
    });
    return employeeId;
  });

  // Claims are for Firestore rules later; the server itself always reads the users document.
  await adminAuth().setCustomUserClaims(uid, { role: input.role });
  return employeeId;
}

export async function rejectRequest(adminUid: string, uid: string, block = false) {
  const db = adminDb();
  const pendingRef = db.collection("pendingRequests").doc(uid);
  await db.runTransaction(async (tx) => {
    const pending = await tx.get(pendingRef);
    if (!pending.exists) throw new ApiError(404, "This request no longer exists.");
    const email = str(pending.data()?.email).toLowerCase();
    tx.delete(pendingRef);
    if (block && email) {
      tx.set(db.collection("blockedEmails").doc(email), {
        email,
        blockedBy: adminUid,
        blockedAt: FieldValue.serverTimestamp(),
      });
    }
    tx.set(db.collection("auditLogs").doc(), {
      action: block ? "REQUEST_REJECTED_AND_BLOCKED" : "REQUEST_REJECTED",
      targetUid: uid,
      performedBy: adminUid,
      detail: { email },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  await deleteOnboarding(uid); // nothing collected about a rejected person is kept
}

/** Administrators only (enforced by the route). Takes effect on the person's next request. */
export async function setEmployeeRole(adminUid: string, uid: string, role: Role) {
  if (uid === adminUid) throw new ApiError(400, "You can't change your own role.");
  const db = adminDb();
  const userRef = db.collection("users").doc(uid);
  const activeRef = db.collection("activeSessions").doc(uid);

  await db.runTransaction(async (tx) => {
    const [snap, active] = await Promise.all([tx.get(userRef), tx.get(activeRef)]);
    if (!snap.exists) throw new ApiError(404, "Employee not found.");
    const current = snap.data() ?? {};
    const from = parseRole(current.role);
    if (from === role) return;

    // Administrators do not clock in, so an open session must be closed first.
    if (role === "admin" && active.exists) {
      throw new ApiError(409, "This person is clocked in. Clock them out first, then change the role.");
    }
    if (from === "admin") {
      const admins = await tx.get(
        db.collection("users").where("role", "==", "admin").where("employmentStatus", "==", "active"),
      );
      const others = admins.docs.filter((d) => d.id !== uid).length;
      if (others < 1) throw new ApiError(400, "At least one active admin must remain.");
    }

    tx.update(userRef, { role, updatedAt: FieldValue.serverTimestamp() });
    tx.set(db.collection("auditLogs").doc(), {
      action: "ROLE_CHANGED",
      targetUid: uid,
      performedBy: adminUid,
      detail: { employeeId: str(current.employeeId), from, to: role },
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await adminAuth().setCustomUserClaims(uid, { role });
}

/** Deletes everything with this person's uid in a collection, in batches. Returns how many were removed. */
async function deleteWhere(collection: string, field: string, value: string): Promise<number> {
  const db = adminDb();
  const snap = await db.collection(collection).where(field, "==", value).get();
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return snap.size;
}

/**
 * Permanently deletes a person (administrators only, enforced by the route): profile, employee ID, sign-in account,
 * onboarding data and documents, and their attendance, leave, expense, advance, correction and notification records.
 * Kept on purpose: closed payroll months (financial records), the audit log (which records this deletion) and offer letters.
 * Administrators can't be deleted here, and nobody can delete themselves. There is no undo.
 */
export async function deleteEmployee(adminUid: string, uid: string) {
  if (uid === adminUid) throw new ApiError(400, "You can't delete your own account.");
  const db = adminDb();
  const snap = await db.collection("users").doc(uid).get();
  if (!snap.exists) throw new ApiError(404, "Employee not found.");
  const u = snap.data() ?? {};
  if (u.role === "admin") throw new ApiError(400, "Administrators can't be deleted here. Change their role to Employee first.");

  // Written first, so the record exists even if a later step fails halfway.
  await db.collection("auditLogs").add({
    action: "EMPLOYEE_DELETED",
    targetUid: uid,
    performedBy: adminUid,
    detail: { employeeId: str(u.employeeId), name: str(u.name), email: str(u.email), role: str(u.role) },
    createdAt: FieldValue.serverTimestamp(),
  });

  await adminAuth().revokeRefreshTokens(uid).catch(() => undefined);
  await adminAuth().deleteUser(uid).catch((e: { code?: string }) => {
    if (e.code !== "auth/user-not-found") throw e;
  });

  for (const c of ["attendance", "corrections", "leaves", "expenses", "advances", "notifications", "employeeIds"]) await deleteWhere(c, "uid", uid);
  if (str(u.employeeId)) await deleteWhere("attendanceEvents", "employeeId", str(u.employeeId));
  await db.collection("activeSessions").doc(uid).delete();
  await db.collection("pendingRequests").doc(uid).delete();
  await deleteOnboarding(uid);
  await db.collection("users").doc(uid).delete();
}

export async function setEmployeeStatus(adminUid: string, uid: string, status: EmploymentStatus) {
  if (uid === adminUid && status === "inactive") {
    throw new ApiError(400, "You can't disable your own account.");
  }
  const db = adminDb();
  const userRef = db.collection("users").doc(uid);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists) throw new ApiError(404, "Employee not found.");
    const current = snap.data() ?? {};
    if (current.employmentStatus === status) return;

    if (status === "inactive" && current.role === "admin") {
      const admins = await tx.get(
        db.collection("users").where("role", "==", "admin").where("employmentStatus", "==", "active"),
      );
      if (admins.size <= 1) throw new ApiError(400, "At least one active admin must remain.");
    }

    tx.update(userRef, { employmentStatus: status, updatedAt: FieldValue.serverTimestamp() });
    tx.set(db.collection("auditLogs").doc(), {
      action: status === "inactive" ? "EMPLOYEE_DISABLED" : "EMPLOYEE_ENABLED",
      targetUid: uid,
      performedBy: adminUid,
      detail: { employeeId: str(current.employeeId) },
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  // Cut off any signed-in sessions straight away. They see the disabled screen on next sign-in.
  if (status === "inactive") await adminAuth().revokeRefreshTokens(uid);
}

export async function getEmployee(uid: string): Promise<EmployeeDetail | null> {
  const snap = await adminDb().collection("users").doc(uid).get();
  if (!snap.exists) return null;
  const x = snap.data() ?? {};
  return {
    uid,
    name: str(x.name),
    email: str(x.email),
    employeeId: str(x.employeeId),
    role: parseRole(x.role),
    employmentStatus: (x.employmentStatus === "active" ? "active" : "inactive") as EmploymentStatus,
    joiningDate: str(x.joiningDate),
    department: str(x.department),
    designation: str(x.designation),
    monthlySalary: typeof x.monthlySalary === "number" ? x.monthlySalary : null,
    flexibleHours: x.flexibleHours === true,
  };
}

/** Administrators only (enforced by the route). The audit log records who changed it, not the amounts. */
export async function setMonthlySalary(adminUid: string, uid: string, monthlySalary: number | null) {
  const db = adminDb();
  const ref = db.collection("users").doc(uid);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Employee not found.");
    if (snap.data()?.role === "admin") throw new ApiError(400, "Administrators are not on payroll.");
    tx.update(ref, { monthlySalary, updatedAt: FieldValue.serverTimestamp() });
    tx.set(db.collection("auditLogs").doc(), {
      action: "SALARY_UPDATED",
      targetUid: uid,
      performedBy: adminUid,
      detail: { employeeId: str(snap.data()?.employeeId) },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Administrators only (enforced by the route). Flexible people are never marked late or absent. */
export async function setFlexibleHours(adminUid: string, uid: string, flexible: boolean) {
  const db = adminDb();
  const ref = db.collection("users").doc(uid);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Employee not found.");
    if (snap.data()?.role === "admin") throw new ApiError(400, "Administrators do not clock in.");
    tx.update(ref, { flexibleHours: flexible, updatedAt: FieldValue.serverTimestamp() });
    tx.set(db.collection("auditLogs").doc(), {
      action: flexible ? "FLEXIBLE_HOURS_ON" : "FLEXIBLE_HOURS_OFF",
      targetUid: uid,
      performedBy: adminUid,
      detail: { employeeId: str(snap.data()?.employeeId) },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

export async function updateEmployee(adminUid: string, uid: string, input: UpdateEmployeeInput) {
  const db = adminDb();
  const ref = db.collection("users").doc(uid);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Employee not found.");
    tx.update(ref, { ...input, updatedAt: FieldValue.serverTimestamp() });
    tx.set(db.collection("auditLogs").doc(), {
      action: "EMPLOYEE_UPDATED",
      targetUid: uid,
      performedBy: adminUid,
      detail: { employeeId: str(snap.data()?.employeeId) },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Administrators only (enforced by the route). Changes the bank details on file, e.g. when someone who had no account opens one. Only the fact it changed is logged, never the numbers. */
export async function setBankDetails(adminUid: string, uid: string, input: Record<string, string>) {
  const { applyConditions, detailsSchema } = await import("@/modules/onboarding/schema");
  const db = adminDb();
  const onRef = db.collection("onboarding").doc(uid);
  const userRef = db.collection("users").doc(uid);
  const [on, user] = await Promise.all([onRef.get(), userRef.get()]);
  const current = (on.data()?.details ?? null) as Record<string, string> | null;
  if (!user.exists || !current) throw new ApiError(404, "This person has no joining details on file, so there is nothing to update.");
  if (user.data()?.role === "admin") throw new ApiError(400, "Administrators are not on payroll.");
  const merged = detailsSchema.parse({ ...current, hasBank: input.hasBank, bankName: input.bankName ?? "", bankAccount: input.bankAccount ?? "", ifsc: input.ifsc ?? "", noBankReason: input.noBankReason ?? "" });
  const { details, problem } = applyConditions(merged);
  if (problem) throw new ApiError(400, problem);
  const batch = db.batch();
  batch.update(onRef, { details, updatedAt: FieldValue.serverTimestamp() });
  batch.update(userRef, { onboardingDetails: details, updatedAt: FieldValue.serverTimestamp() });
  batch.set(db.collection("auditLogs").doc(), {
    action: "BANK_DETAILS_UPDATED",
    targetUid: uid,
    performedBy: adminUid,
    detail: { employeeId: str(user.data()?.employeeId), hasBank: details.hasBank },
    createdAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
}

/** The bank section of someone's joining details, for the edit form. */
export async function getBankDetails(uid: string): Promise<{ hasBank: string; bankName: string; bankAccount: string; ifsc: string; noBankReason: string } | null> {
  const d = ((await adminDb().collection("onboarding").doc(uid).get()).data()?.details ?? null) as Record<string, string> | null;
  if (!d) return null;
  return { hasBank: d.hasBank ?? "", bankName: d.bankName ?? "", bankAccount: d.bankAccount ?? "", ifsc: d.ifsc ?? "", noBankReason: d.noBankReason ?? "" };
}
