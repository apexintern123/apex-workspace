import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { ApiError, handle } from "@/lib/api/http";
import { SESSION_COOKIE, SESSION_MAX_AGE_MS } from "@/lib/auth/session";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";

const MAX_PENDING = 300;

const bodySchema = z.object({ idToken: z.string().min(20, "Missing sign-in token") });

export function POST(req: Request) {
  return handle(async () => {
    rateLimit(`session:${clientIp(req)}`, 20, 60_000);
    const { idToken } = bodySchema.parse(await req.json());
    const auth = adminAuth();

    let decoded;
    try {
      decoded = await auth.verifyIdToken(idToken, true);
    } catch {
      throw new ApiError(401, "Sign-in could not be verified. Try again.");
    }
    if (!decoded.email) throw new ApiError(400, "Your Google account has no email address.");

    // Anyone who signs in without an employee profile joins the pending list. No access yet.
    const db = adminDb();

    // Blocked addresses get nothing: no pending request, no session.
    const blocked = await db.collection("blockedEmails").doc(decoded.email.toLowerCase()).get();
    if (blocked.exists) throw new ApiError(403, "This account is not allowed to use the portal.");

    const userSnap = await db.collection("users").doc(decoded.uid).get();
    if (!userSnap.exists) {
      const pendingRef = db.collection("pendingRequests").doc(decoded.uid);
      const pendingSnap = await pendingRef.get();
      if (!pendingSnap.exists) {
        const total = (await db.collection("pendingRequests").count().get()).data().count;
        if (total >= MAX_PENDING) {
          throw new ApiError(503, "Sign-ups are busy right now. Try again later or contact your administrator.");
        }
        await pendingRef.set({
          uid: decoded.uid,
          name: typeof decoded.name === "string" && decoded.name ? decoded.name : decoded.email,
          email: decoded.email,
          requestedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_MS });
    (await cookies()).set(SESSION_COOKIE, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_MS / 1000,
    });
    return NextResponse.json({ ok: true });
  });
}
