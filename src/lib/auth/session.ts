import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import type { Role } from "@/types";

export const SESSION_COOKIE = "apex_session";
export const SESSION_MAX_AGE_MS = 5 * 24 * 60 * 60 * 1000;

export type Profile = {
  employeeId: string;
  designation: string;
  department: string;
  phone: string;
  joiningDate: string;
};

export type AccessState =
  | { kind: "anonymous" }
  | { kind: "pending"; uid: string; email: string; name: string }
  | { kind: "disabled"; uid: string; email: string; name: string }
  | { kind: "active"; uid: string; email: string; name: string; role: Role; profile: Profile };

/**
 * The single source of truth for who is calling.
 * Verifies the session cookie (including revocation) and reads the role and
 * status from Firestore. Nothing the browser sends is trusted for roles.
 */
export const getAccessState = cache(async (): Promise<AccessState> => {
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!cookie) return { kind: "anonymous" };

  const auth = adminAuth();
  let decoded;
  try {
    decoded = await auth.verifySessionCookie(cookie, true);
  } catch {
    return { kind: "anonymous" };
  }

  const email = decoded.email ?? "";
  const name = typeof decoded.name === "string" && decoded.name ? decoded.name : email;

  const snap = await adminDb().collection("users").doc(decoded.uid).get();
  if (!snap.exists) return { kind: "pending", uid: decoded.uid, email, name };

  const d = snap.data() ?? {};
  const profileName = typeof d.name === "string" && d.name ? d.name : name;
  if (d.employmentStatus !== "active") {
    return { kind: "disabled", uid: decoded.uid, email, name: profileName };
  }

  return {
    kind: "active",
    uid: decoded.uid,
    email,
    name: profileName,
    role: d.role === "admin" ? "admin" : "worker",
    profile: {
      employeeId: String(d.employeeId ?? ""),
      designation: String(d.designation ?? ""),
      department: String(d.department ?? ""),
      phone: String(d.phone ?? ""),
      joiningDate: String(d.joiningDate ?? ""),
    },
  };
});
