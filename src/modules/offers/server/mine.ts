import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { offerForEmail } from "@/modules/onboarding/server/service";

export type MyOffer = { id: string; refNo: string; signed: boolean; signedAt: string | null };

/** The offer letter written for this person's email, for their Profile page. Null if there is none. */
export async function myOffer(email: string): Promise<MyOffer | null> {
  const o = await offerForEmail(email);
  return o ? { id: o.id, refNo: o.refNo, signed: o.status === "signed", signedAt: o.employeeSignedAt } : null;
}

/** Signing after joining (people approved before their letter was issued). Same effect as signing during onboarding. */
export async function signMyOffer(uid: string, email: string, signature: string) {
  const o = await offerForEmail(email);
  if (!o) throw new ApiError(404, "There is no offer letter for your email.");
  if (o.status !== "issued") throw new ApiError(409, "You have already signed this letter.");
  await adminDb().collection("offerLetters").doc(o.id).update({
    employeeSignature: signature,
    employeeSignedAt: FieldValue.serverTimestamp(),
    employeeUid: uid,
    status: "signed",
    updatedAt: FieldValue.serverTimestamp(),
  });
  await adminDb().collection("auditLogs").add({ action: "OFFER_SIGNED_BY_EMPLOYEE", targetUid: uid, performedBy: uid, detail: { offerId: o.id }, createdAt: FieldValue.serverTimestamp() });
}
