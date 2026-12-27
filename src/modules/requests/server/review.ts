import "server-only";
import { FieldValue, type DocumentData } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import type { Role } from "@/types";
import type { HrReview, HrStage, RequestKind } from "../types";

const STAGES: HrStage[] = ["pending", "recommended", "declined", "skipped"];

/** Old requests saved before this step have no HR stage: they count as waiting for HR. */
export function readHr(x: DocumentData): HrReview {
  return {
    stage: STAGES.includes(x.hrStage) ? x.hrStage : "pending",
    note: String(x.hrNote ?? ""),
    byName: String(x.hrByName ?? ""),
    at: tsToIso(x.hrAt),
  };
}

/** What a new request starts with: HR's own requests skip the HR step. */
export function initialHrFields(requesterRole: Role) {
  return { hrStage: requesterRole === "hr" ? "skipped" : "pending" };
}

/** HR gives an opinion; an admin still decides. Allowed while the request is waiting, and can be changed. */
export async function reviewRequest(kind: RequestKind, id: string, hr: { uid: string; name: string }, recommend: boolean, note: string) {
  const ref = adminDb().collection(kind).doc(id);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Request not found.");
    const x = snap.data() ?? {};
    if (x.status !== "pending") throw new ApiError(409, "This request was already decided or withdrawn.");
    if (x.uid === hr.uid || x.hrStage === "skipped") throw new ApiError(403, "An admin reviews HR's own requests.");
    tx.update(ref, {
      hrStage: recommend ? "recommended" : "declined",
      hrNote: note,
      hrBy: hr.uid,
      hrByName: hr.name,
      hrAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(adminDb().collection("auditLogs").doc(), {
      action: recommend ? "REQUEST_HR_RECOMMENDED" : "REQUEST_HR_DECLINED",
      targetUid: String(x.uid ?? ""),
      performedBy: hr.uid,
      detail: { kind, requestId: id },
      createdAt: FieldValue.serverTimestamp(),
    });
  });
}

/** Requests HR has not looked at yet (not their own). */
export async function countAwaitingHr(hrUid: string): Promise<number> {
  const kinds: RequestKind[] = ["expenses", "leaves", "advances"];
  const snaps = await Promise.all(kinds.map((k) => adminDb().collection(k).where("status", "==", "pending").limit(300).get()));
  return snaps.flatMap((s) => s.docs).filter((d) => {
    const x = d.data();
    return x.uid !== hrUid && readHr(x).stage === "pending";
  }).length;
}
