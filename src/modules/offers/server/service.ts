import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { tsToIso } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/api/http";
import type { OfferFields } from "@/lib/validation/offers";
import type { OfferLetter, OfferStatus } from "../types";

const col = () => adminDb().collection("offerLetters");
type Actor = { uid: string; name: string };

const audit = (action: string, actor: Actor, detail: Record<string, unknown>) =>
  adminDb().collection("auditLogs").add({ action, targetUid: null, performedBy: actor.uid, detail, createdAt: FieldValue.serverTimestamp() });

function toOffer(id: string, x: FirebaseFirestore.DocumentData): OfferLetter {
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    id,
    refNo: s(x.refNo),
    version: Number(x.version ?? 1),
    status: (x.status as OfferStatus) ?? "draft",
    supersedes: typeof x.supersedes === "string" ? x.supersedes : null,
    createdByName: s(x.createdByName),
    issuedAt: tsToIso(x.issuedAt),
    issuedByName: typeof x.issuedByName === "string" ? x.issuedByName : null,
    adminSignature: typeof x.adminSignature === "string" ? x.adminSignature : null,
    employeeSignature: typeof x.employeeSignature === "string" ? x.employeeSignature : null,
    employeeSignedAt: tsToIso(x.employeeSignedAt),
    updatedAt: tsToIso(x.updatedAt),
    candidateName: s(x.candidateName),
    email: s(x.email),
    employmentType: x.employmentType === "internship" ? "internship" : "fulltime",
    internshipMonths: Number(x.internshipMonths ?? 0),
    designation: s(x.designation),
    department: s(x.department),
    workLocation: s(x.workLocation),
    // Older letters stored a single name as text.
    reportingTo: Array.isArray(x.reportingTo) ? x.reportingTo.filter((n: unknown): n is string => typeof n === "string").join(", ") : s(x.reportingTo),
    monthlySalary: Number(x.monthlySalary ?? 0),
    joiningDate: s(x.joiningDate),
    workingHours: s(x.workingHours),
    probationMonths: Number(x.probationMonths ?? 0),
    noticeDays: Number(x.noticeDays ?? 0),
  };
}

export async function getOffer(id: string): Promise<OfferLetter | null> {
  const snap = await col().doc(id).get();
  return snap.exists ? toOffer(snap.id, snap.data()!) : null;
}

export async function listOffers(): Promise<OfferLetter[]> {
  const snap = await col().limit(300).get();
  return snap.docs.map((d) => toOffer(d.id, d.data())).sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
}

/** Staff. Starts a draft with the next reference number (OFR-001, OFR-002, ...). */
export async function createOffer(actor: Actor, f: OfferFields): Promise<string> {
  const db = adminDb();
  const counter = db.collection("counters").doc("offerId");
  const ref = col().doc();
  await db.runTransaction(async (tx) => {
    const n = Number((await tx.get(counter)).data()?.next ?? 1);
    tx.set(counter, { next: n + 1 });
    tx.set(ref, {
      ...f,
      refNo: `OFR-${String(n).padStart(3, "0")}`,
      version: 1,
      status: "draft",
      supersedes: null,
      createdBy: actor.uid,
      createdByName: actor.name,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await audit("OFFER_CREATED", actor, { id: ref.id, candidate: f.candidateName });
  return ref.id;
}

async function mustBeDraft(id: string) {
  const o = await getOffer(id);
  if (!o) throw new ApiError(404, "Offer letter not found.");
  if (o.status !== "draft") throw new ApiError(409, "This letter is issued and locked. Create a new version to change details.");
  return o;
}

export async function updateOffer(actor: Actor, id: string, f: OfferFields) {
  await mustBeDraft(id);
  await col().doc(id).update({ ...f, updatedAt: FieldValue.serverTimestamp() });
  await audit("OFFER_UPDATED", actor, { id });
}

/**
 * HR and admins delete drafts. Only an administrator deletes a letter that was issued, signed or replaced.
 * Deleting a newer version brings the older one back into force.
 */
export async function deleteOffer(actor: Actor & { role: string }, id: string) {
  const o = await getOffer(id);
  if (!o) throw new ApiError(404, "Offer letter not found.");
  if (o.status !== "draft" && actor.role !== "admin") throw new ApiError(403, "Only an administrator can delete a letter that was issued.");
  const old = o.supersedes ? await getOffer(o.supersedes) : null;
  const batch = adminDb().batch();
  batch.delete(col().doc(id));
  if (old && old.status === "superseded" && o.status !== "draft") {
    batch.update(col().doc(old.id), { status: old.employeeSignature ? "signed" : "issued", updatedAt: FieldValue.serverTimestamp() });
  }
  await batch.commit();
  await audit("OFFER_DELETED", actor, { id, refNo: o.refNo, version: o.version, status: o.status, candidate: o.candidateName });
}

/** Admin only. Locks the letter with the admin's drawn signature; an older version it replaces becomes "superseded". */
export async function issueOffer(actor: Actor, id: string, signature: string) {
  const db = adminDb();
  await db.runTransaction(async (tx) => {
    const ref = col().doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ApiError(404, "Offer letter not found.");
    if (snap.data()!.status !== "draft") throw new ApiError(409, "This letter is already issued.");
    const old = typeof snap.data()!.supersedes === "string" ? col().doc(snap.data()!.supersedes as string) : null;
    tx.update(ref, {
      status: "issued",
      adminSignature: signature,
      issuedAt: FieldValue.serverTimestamp(),
      issuedBy: actor.uid,
      issuedByName: actor.name,
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (old) tx.update(old, { status: "superseded", updatedAt: FieldValue.serverTimestamp() });
  });
  await audit("OFFER_ISSUED", actor, { id });
}

/** Staff. Copies an issued letter into a new draft with the next version number. */
export async function reviseOffer(actor: Actor, id: string): Promise<string> {
  const o = await getOffer(id);
  if (!o) throw new ApiError(404, "Offer letter not found.");
  if (o.status !== "issued" && o.status !== "signed") throw new ApiError(409, "Only an issued letter can get a new version.");
  const existing = await col().where("supersedes", "==", id).where("status", "==", "draft").limit(1).get();
  if (!existing.empty) return existing.docs[0].id;
  const ref = col().doc();
  const { id: _id, status: _s, issuedAt: _i, issuedByName: _ib, adminSignature: _a, employeeSignature: _e, employeeSignedAt: _es, updatedAt: _u, createdByName: _c, supersedes: _sp, version, ...fields } = o;
  void [_id, _s, _i, _ib, _a, _e, _es, _u, _c, _sp];
  await ref.set({
    ...fields,
    version: version + 1,
    status: "draft",
    supersedes: id,
    createdBy: actor.uid,
    createdByName: actor.name,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await audit("OFFER_REVISED", actor, { from: id, to: ref.id });
  return ref.id;
}
