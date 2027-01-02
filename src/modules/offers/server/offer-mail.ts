import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { sendMail } from "@/lib/mail";
import { offerEmail } from "../offer-email";
import { renderOffer } from "./pdf";
import { getOffer } from "./service";

const PORTAL_URL = process.env.APP_URL || "https://apexsmarthome-hq.vercel.app";

/** Emails an issued (or signed) offer letter, with the PDF attached, to the candidate. */
export async function emailOffer(actor: { uid: string; name: string }, id: string) {
  const o = await getOffer(id);
  if (!o) throw new ApiError(404, "Offer letter not found.");
  if (o.status === "draft") throw new ApiError(400, "Issue the letter first. A draft can't be emailed.");
  if (o.status === "superseded") throw new ApiError(400, "This letter was replaced by a newer version. Email the newer one.");
  const pdf = await renderOffer(o);
  const mail = offerEmail(o, PORTAL_URL);
  try {
    await sendMail({
      to: o.email,
      ...mail,
      attachments: [{ filename: `Offer-Letter-${o.refNo}-${o.candidateName.replace(/[^A-Za-z0-9]+/g, "-")}.pdf`, content: Buffer.from(pdf), contentType: "application/pdf" }],
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    throw new ApiError(502, msg.startsWith("Email is not set up") ? msg : "Could not send the email. Check the mail settings and try again.");
  }
  await adminDb().collection("offerLetters").doc(id).update({ emailedAt: FieldValue.serverTimestamp() });
  await adminDb().collection("auditLogs").add({ action: "OFFER_EMAILED", targetUid: null, performedBy: actor.uid, detail: { offerId: id, refNo: o.refNo }, createdAt: FieldValue.serverTimestamp() });
}
