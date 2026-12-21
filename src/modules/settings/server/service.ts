import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { DEFAULT_SETTINGS, type AttendanceSettings } from "../types";

const ref = () => adminDb().collection("settings").doc("attendance");

export async function getSettings(): Promise<AttendanceSettings> {
  const snap = await ref().get();
  const x = snap.data();
  if (!x) return DEFAULT_SETTINGS;
  return {
    lateAfter: typeof x.lateAfter === "string" ? x.lateAfter : DEFAULT_SETTINGS.lateAfter,
    graceMinutes: typeof x.graceMinutes === "number" ? x.graceMinutes : DEFAULT_SETTINGS.graceMinutes,
    weeklyOff: Array.isArray(x.weeklyOff) ? x.weeklyOff.filter((n: unknown) => typeof n === "number") : DEFAULT_SETTINGS.weeklyOff,
  };
}

export async function saveSettings(adminUid: string, input: AttendanceSettings) {
  const db = adminDb();
  const weeklyOff = Array.from(new Set(input.weeklyOff)).sort();
  const batch = db.batch();
  batch.set(ref(), { ...input, weeklyOff, updatedBy: adminUid, updatedAt: FieldValue.serverTimestamp() });
  batch.set(db.collection("auditLogs").doc(), {
    action: "SETTINGS_UPDATED",
    targetUid: null,
    performedBy: adminUid,
    detail: { ...input, weeklyOff },
    createdAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
}
