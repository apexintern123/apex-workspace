import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { tsToIso } from "@/lib/firebase/serialize";
import { getAccessState } from "@/lib/auth/session";
import { ALLOWED_MIME, DOCUMENTS, documentApplies, MAX_FILE_BYTES, MIN_REASON_CHARS, QUIZ, TERMS_VERSION } from "../content";
import { QUIZ_ANSWERS } from "./answers";
import { applyConditions, detailsSchema, type OnboardingDetails } from "../schema";
import type { OfferLetter } from "@/modules/offers/types";
import { DIRECTOR_EMAILS } from "@/lib/org";

const col = () => adminDb().collection("onboarding");
const docsCol = () => adminDb().collection("onboardingDocs");
const docId = (uid: string, key: string) => `${uid}__${key}`;

export type OnboardingStatus = "in_progress" | "submitted" | "changes_requested";
export type Step = "details" | "offer" | "documents" | "terms" | "quiz" | "waiting" | "fix";

export type OnboardingView = {
  status: OnboardingStatus;
  step: Step;
  details: OnboardingDetails | null;
  uploaded: { key: string; name: string; size: number; mime: string }[];
  /** Previous-job documents they can't provide: document key -> their reason. */
  missingDocs: Record<string, string>;
  offer: { refNo: string; signed: boolean } | null;
  termsAccepted: boolean;
  failedAttempts: number;
  changesNote: string | null;
};

/** For the onboarding API routes: only someone signed in who has no employee profile yet. */
export async function requirePendingApi() {
  const s = await getAccessState();
  if (s.kind === "anonymous") throw new ApiError(401, "Please sign in.");
  if (s.kind !== "pending") throw new ApiError(403, "Not allowed.");
  return s;
}

/** The newest issued (or signed) offer letter written for this email, if any. */
export async function offerForEmail(email: string): Promise<OfferLetter | null> {
  const { getOffer } = await import("@/modules/offers/server/service");
  const snap = await adminDb().collection("offerLetters").where("email", "==", email.toLowerCase()).get();
  const live = snap.docs.filter((d) => d.data().status === "issued" || d.data().status === "signed");
  if (live.length === 0) return null;
  live.sort((a, b) => Number(b.data().version ?? 1) - Number(a.data().version ?? 1));
  return getOffer(live[0].id);
}

const asReasons = (v: unknown): Record<string, string> =>
  v && typeof v === "object" ? Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, r]) => [k, String(r)])) : {};

/** Documents this person has to deal with: previous-job papers only for people who have worked before. */
export const documentsFor = (details: OnboardingDetails | null | undefined) =>
  DOCUMENTS.filter((d) => documentApplies(d, details));

/** Required documents that are neither uploaded nor explained with a reason. */
function stillNeeded(details: OnboardingDetails | null | undefined, have: Set<string>, reasons: Record<string, string>) {
  return documentsFor(details).filter((d) => d.required && !have.has(d.key) && !(d.experienceOnly && reasons[d.key]));
}

async function ensure(uid: string) {
  const ref = col().doc(uid);
  const snap = await ref.get();
  if (!snap.exists) await ref.set({ status: "in_progress", failedAttempts: 0, createdAt: FieldValue.serverTimestamp() });
  return ref;
}

export async function getOnboarding(uid: string, email: string): Promise<OnboardingView> {
  const ref = await ensure(uid);
  const x = (await ref.get()).data() ?? {};
  const status = (x.status as OnboardingStatus) ?? "in_progress";
  const uploadedSnap = await docsCol().where("uid", "==", uid).get();
  const uploaded = uploadedSnap.docs.map((d) => ({ key: String(d.data().key), name: String(d.data().name ?? ""), size: Number(d.data().size ?? 0), mime: String(d.data().mime ?? "") }));
  const offer = await offerForEmail(email);
  const termsAccepted = x.termsVersion === TERMS_VERSION && Boolean(x.termsAcceptedAt);

  let step: Step;
  if (status === "submitted") step = "waiting";
  else if (status === "changes_requested") step = "fix";
  else if (!x.details) step = "details";
  else if (offer && offer.status === "issued") step = "offer";
  else if (!x.docsConfirmedAt) step = "documents";
  else if (!termsAccepted) step = "terms";
  else step = "quiz";

  return {
    status,
    step,
    details: (x.details as OnboardingDetails) ?? null,
    uploaded,
    missingDocs: asReasons(x.missingDocs),
    offer: offer ? { refNo: offer.refNo, signed: offer.status === "signed" } : null,
    termsAccepted,
    failedAttempts: Number(x.failedAttempts ?? 0),
    changesNote: typeof x.changesNote === "string" ? x.changesNote : null,
  };
}

async function mustBeEditable(uid: string) {
  const ref = await ensure(uid);
  const status = (await ref.get()).data()?.status;
  if (status === "submitted") throw new ApiError(409, "Your details are already with the administrators.");
  return ref;
}

export async function saveDetails(uid: string, input: unknown) {
  const parsed = detailsSchema.parse(input);
  const { details, problem } = applyConditions(parsed);
  if (problem) throw new ApiError(400, problem);
  const ref = await mustBeEditable(uid);
  await ref.update({ details, updatedAt: FieldValue.serverTimestamp() });
}

function sniff(buf: Buffer): (typeof ALLOWED_MIME)[number] | null {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "image/png";
  if (buf.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
  return null;
}

export async function saveDocument(uid: string, key: string, name: string, mime: string, dataBase64: string) {
  if (!DOCUMENTS.some((d) => d.key === key)) throw new ApiError(400, "Unknown document.");
  const buf = Buffer.from(dataBase64, "base64");
  if (buf.length === 0) throw new ApiError(400, "That file is empty.");
  if (buf.length > MAX_FILE_BYTES) throw new ApiError(413, "That file is too big. Upload a photo of the document, or a PDF under 700 KB.");
  if (sniff(buf) !== mime) throw new ApiError(400, "That file isn't a valid photo or PDF.");
  const ref = await mustBeEditable(uid);
  await docsCol().doc(docId(uid, key)).set({ uid, key, name: name.slice(0, 120), mime, size: buf.length, data: buf, uploadedAt: FieldValue.serverTimestamp() });
  await ref.update({ [`missingDocs.${key}`]: FieldValue.delete() }); // a file replaces any earlier "I don't have it"
}

/** "I don't have this document": a reason for the admin, who can still approve. An empty reason takes it back. */
export async function saveMissingReason(uid: string, key: string, reason: string) {
  const spec = DOCUMENTS.find((d) => d.key === key);
  if (!spec?.experienceOnly) throw new ApiError(400, "You can only explain missing previous-job documents.");
  const text = reason.trim();
  if (text !== "" && text.length < MIN_REASON_CHARS) throw new ApiError(400, `Say why in a few words (at least ${MIN_REASON_CHARS} characters).`);
  const ref = await mustBeEditable(uid);
  await ref.update({ [`missingDocs.${key}`]: text === "" ? FieldValue.delete() : text.slice(0, 300) });
}

export async function confirmDocuments(uid: string) {
  const ref = await mustBeEditable(uid);
  await checkDocuments(uid);
  await ref.update({ docsConfirmedAt: FieldValue.serverTimestamp() });
}

export async function signOffer(uid: string, email: string, signature: string) {
  await mustBeEditable(uid);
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

export async function acceptTerms(uid: string) {
  const ref = await mustBeEditable(uid);
  const x = (await ref.get()).data() ?? {};
  if (!x.details || !x.docsConfirmedAt) throw new ApiError(409, "Finish the earlier steps first.");
  await ref.update({ termsVersion: TERMS_VERSION, termsAcceptedAt: FieldValue.serverTimestamp() });
}

/** All answers must be right. A wrong answer clears the tick, so they have to read the terms again before the next try. */
export async function submitQuiz(uid: string, answers: number[]): Promise<{ passed: boolean }> {
  const ref = await mustBeEditable(uid);
  const x = (await ref.get()).data() ?? {};
  if (x.termsVersion !== TERMS_VERSION || !x.termsAcceptedAt) throw new ApiError(409, "Read and accept the terms first.");
  if (answers.length !== QUIZ.length) throw new ApiError(400, "Answer every question.");
  const passed = QUIZ_ANSWERS.every((a, i) => answers[i] === a);
  if (!passed) {
    await ref.update({ failedAttempts: FieldValue.increment(1), termsAcceptedAt: FieldValue.delete(), termsVersion: FieldValue.delete() });
    return { passed: false };
  }
  await ref.update({ status: "submitted", quizPassedAt: FieldValue.serverTimestamp(), submittedAt: FieldValue.serverTimestamp(), changesNote: FieldValue.delete() });
  return { passed: true };
}

/** After "send back for changes": they fix things and send again, without redoing the quiz. */
export async function resubmit(uid: string, email: string) {
  const ref = col().doc(uid);
  const x = (await ref.get()).data() ?? {};
  if (x.status !== "changes_requested") throw new ApiError(409, "Nothing to resubmit.");
  if (!x.details) throw new ApiError(400, "Fill in your details first.");
  const offer = await offerForEmail(email);
  if (offer && offer.status === "issued") throw new ApiError(400, "Sign your offer letter first.");
  await checkDocuments(uid);
  await ref.update({ status: "submitted", submittedAt: FieldValue.serverTimestamp(), changesNote: FieldValue.delete() });
}

async function checkDocuments(uid: string) {
  const x = (await col().doc(uid).get()).data() ?? {};
  const have = new Set((await docsCol().where("uid", "==", uid).get()).docs.map((d) => String(d.data().key)));
  const missing = stillNeeded(x.details as OnboardingDetails | null, have, asReasons(x.missingDocs));
  if (missing.length) throw new ApiError(400, `Still needed: ${missing.map((m) => m.label).join(", ")}.`);
}

// ---- Staff side ----

export type ReviewView = OnboardingView & {
  uid: string;
  termsVersion: string | null;
  termsAcceptedAt: string | null;
  quizPassedAt: string | null;
  submittedAt: string | null;
  offerId: string | null;
  offerSignedAt: string | null;
  /** What the offer letter says, used to pre-fill the approval form. */
  offerDepartment: string;
  offerDesignation: string;
  email: string;
  name: string;
};

export async function getReview(uid: string): Promise<ReviewView | null> {
  const snap = await col().doc(uid).get();
  if (!snap.exists) return null;
  const x = snap.data()!;
  const pending = await adminDb().collection("pendingRequests").doc(uid).get();
  const user = await adminDb().collection("users").doc(uid).get();
  const email = String(pending.data()?.email ?? user.data()?.email ?? "");
  const name = String(pending.data()?.name ?? user.data()?.name ?? email);
  const uploaded = (await docsCol().where("uid", "==", uid).get()).docs.map((d) => ({ key: String(d.data().key), name: String(d.data().name ?? ""), size: Number(d.data().size ?? 0), mime: String(d.data().mime ?? "") }));
  const offer = email ? await offerForEmail(email) : null;
  return {
    uid, email, name,
    status: (x.status as OnboardingStatus) ?? "in_progress",
    step: "waiting",
    details: (x.details as OnboardingDetails) ?? null,
    uploaded,
    missingDocs: asReasons(x.missingDocs),
    offer: offer ? { refNo: offer.refNo, signed: offer.status === "signed" } : null,
    termsAccepted: Boolean(x.termsAcceptedAt),
    failedAttempts: Number(x.failedAttempts ?? 0),
    changesNote: typeof x.changesNote === "string" ? x.changesNote : null,
    termsVersion: typeof x.termsVersion === "string" ? x.termsVersion : null,
    termsAcceptedAt: tsToIso(x.termsAcceptedAt),
    quizPassedAt: tsToIso(x.quizPassedAt),
    submittedAt: tsToIso(x.submittedAt),
    offerId: offer?.id ?? null,
    offerSignedAt: offer?.employeeSignedAt ?? null,
    offerDepartment: offer?.department ?? (DIRECTOR_EMAILS.includes(email.toLowerCase()) ? "Director" : ""),
    offerDesignation: offer?.designation ?? (DIRECTOR_EMAILS.includes(email.toLowerCase()) ? "Director" : ""),
  };
}

export async function getUploadedFile(uid: string, key: string): Promise<{ data: Buffer; mime: string; name: string } | null> {
  const snap = await docsCol().doc(docId(uid, key)).get();
  if (!snap.exists) return null;
  const x = snap.data()!;
  return { data: Buffer.from(x.data as Uint8Array), mime: String(x.mime), name: String(x.name ?? key) };
}

export async function requestChanges(actor: { uid: string; name: string }, uid: string, note: string) {
  const ref = col().doc(uid);
  const x = (await ref.get()).data();
  if (!x) throw new ApiError(404, "Nothing to send back.");
  if (x.status !== "submitted") throw new ApiError(409, "They haven't sent their details yet.");
  await ref.update({ status: "changes_requested", changesNote: note, updatedAt: FieldValue.serverTimestamp() });
  await adminDb().collection("auditLogs").add({ action: "ONBOARDING_SENT_BACK", targetUid: uid, performedBy: actor.uid, detail: { note }, createdAt: FieldValue.serverTimestamp() });
}

/** Number of people whose details are complete and waiting for a decision. */
export async function countSubmitted(): Promise<number> {
  return (await col().where("status", "==", "submitted").count().get()).data().count;
}

/** Status for each pending person, for the Pending list. */
export async function statusByUid(uids: string[]): Promise<Map<string, OnboardingStatus>> {
  const out = new Map<string, OnboardingStatus>();
  await Promise.all(uids.map(async (u) => { const s = await col().doc(u).get(); out.set(u, (s.data()?.status as OnboardingStatus) ?? "in_progress"); }));
  return out;
}

/** Removes everything collected for someone who was rejected. */
export async function deleteOnboarding(uid: string) {
  const files = await docsCol().where("uid", "==", uid).get();
  const batch = adminDb().batch();
  files.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(col().doc(uid));
  await batch.commit();
}
