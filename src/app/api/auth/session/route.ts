import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { ApiError, handle } from "@/lib/api/http";
import { SESSION_COOKIE, SESSION_MAX_AGE_MS } from "@/lib/auth/session";

const bodySchema = z.object({ idToken: z.string().min(20, "Missing sign-in token") });

export function POST(req: Request) {
  return handle(async () => {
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
    const userSnap = await db.collection("users").doc(decoded.uid).get();
    if (!userSnap.exists) {
      const pendingRef = db.collection("pendingRequests").doc(decoded.uid);
      const pendingSnap = await pendingRef.get();
      if (!pendingSnap.exists) {
        await pendingRef.set({
          uid: decoded.uid,
          name: typeof decoded.name === "string" && decoded.name ? decoded.name : decoded.email,
          email: decoded.email,
          requestedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_MS });
    cookies().set(SESSION_COOKIE, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_MS / 1000,
    });
    return NextResponse.json({ ok: true });
  });
}
