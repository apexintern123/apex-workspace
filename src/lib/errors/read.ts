import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { tsToIso } from "@/lib/firebase/serialize";

export type ErrorRow = { id: string; where: string; message: string; stack: string; count: number; firstAt: string | null; lastAt: string | null };

export async function listOpenErrors(): Promise<ErrorRow[]> {
  const snap = await adminDb().collection("errorLogs").where("resolved", "==", false).limit(100).get();
  return snap.docs
    .map((d) => {
      const x = d.data();
      return { id: d.id, where: String(x.where ?? ""), message: String(x.message ?? ""), stack: String(x.stack ?? ""), count: Number(x.count ?? 1), firstAt: tsToIso(x.firstAt), lastAt: tsToIso(x.lastAt) };
    })
    .sort((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
}

/** Open errors seen in the last 24 hours, for the admin's red badge. */
export async function countRecentErrors(): Promise<number> {
  const since = Date.now() - 24 * 3600 * 1000;
  return (await listOpenErrors()).filter((e) => e.lastAt && new Date(e.lastAt).getTime() >= since).length;
}

export async function clearErrors(): Promise<void> {
  const snap = await adminDb().collection("errorLogs").where("resolved", "==", false).limit(400).get();
  if (snap.empty) return;
  const batch = adminDb().batch();
  snap.docs.forEach((d) => batch.update(d.ref, { resolved: true }));
  await batch.commit();
}
