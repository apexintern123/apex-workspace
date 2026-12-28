import "server-only";
import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";

/**
 * Records an unexpected server error so an administrator can see it on the System page.
 * Same error again = same document with a higher count. Never throws: logging must not break a request.
 * Only the message and where it happened are kept (no request bodies, no cookies, no personal data).
 */
export async function logServerError(error: unknown, where: string): Promise<void> {
  try {
    const message = (error instanceof Error ? error.message : String(error)).slice(0, 300);
    const stack = error instanceof Error ? (error.stack ?? "").split("\n").slice(1, 4).join("\n").slice(0, 500) : "";
    const id = createHash("sha1").update(`${where}|${message}`).digest("hex").slice(0, 20);
    const ref = adminDb().collection("errorLogs").doc(id);
    await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists) tx.update(ref, { count: FieldValue.increment(1), lastAt: FieldValue.serverTimestamp(), resolved: false });
      else tx.set(ref, { where, message, stack, count: 1, firstAt: FieldValue.serverTimestamp(), lastAt: FieldValue.serverTimestamp(), resolved: false });
    });
  } catch {
    /* ignore */
  }
}
