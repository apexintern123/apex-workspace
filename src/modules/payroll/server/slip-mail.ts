import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { ApiError } from "@/lib/api/http";
import { sendMail } from "@/lib/mail";
import { monthRange } from "../month";
import { buildSlip } from "../slip";
import { slipEmail } from "../slip-email";
import { getRun } from "./runs";
import { renderSlip } from "./slip-pdf";

/** Emails one person's closed-month slip to the address they signed in with. Returns false if they have nothing to be paid. */
export async function emailSlip(actor: { uid: string; name: string }, month: string, uid: string): Promise<boolean> {
  const run = await getRun(month);
  if (!run) throw new ApiError(400, "Close the month first. A slip can only be emailed once the month is closed.");
  const row = run.rows.find((r) => r.uid === uid);
  if (!row) throw new ApiError(404, "No slip for this person in that month.");
  if (!(row.net > 0)) return false;
  const user = (await adminDb().collection("users").doc(uid).get()).data();
  const to = typeof user?.email === "string" ? user.email : "";
  if (!to) throw new ApiError(400, "This person has no email address on file.");
  const org = { designation: String(user?.designation ?? ""), department: String(user?.department ?? "") };
  const label = monthRange(month).label;
  const pdf = await renderSlip(buildSlip(row, label, String(user?.joiningDate ?? ""), run.paid[uid] ?? null, org));
  const mail = slipEmail({ name: row.name, monthLabel: label, senderName: actor.name });
  try {
    await sendMail({ to, ...mail, attachments: [{ filename: `Salary-Slip-${row.employeeId}-${month}.pdf`, content: Buffer.from(pdf), contentType: "application/pdf" }] });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    throw new ApiError(502, msg.startsWith("Email is not set up") ? msg : "Could not send the email. Check the mail settings and try again.");
  }
  await adminDb().collection("payrollRuns").doc(month).update({ [`emailed.${uid}`]: new Date().toISOString() });
  await adminDb().collection("auditLogs").add({ action: "SLIP_EMAILED", targetUid: uid, performedBy: actor.uid, detail: { month }, createdAt: FieldValue.serverTimestamp() });
  return true;
}

/** Everyone in the month who has a slip and has not been emailed yet. */
export async function emailAllSlips(actor: { uid: string; name: string }, month: string): Promise<{ sent: number; failed: number }> {
  const run = await getRun(month);
  if (!run) throw new ApiError(400, "Close the month first.");
  let sent = 0;
  let failed = 0;
  for (const r of run.rows.filter((x) => x.net > 0 && !run.emailed?.[x.uid])) {
    try {
      if (await emailSlip(actor, month, r.uid)) sent += 1;
    } catch {
      failed += 1;
    }
  }
  return { sent, failed };
}
