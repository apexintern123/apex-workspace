import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { tsToIso } from "@/lib/firebase/serialize";
import { istDateKey } from "@/lib/time";
import { countRecentErrors } from "@/lib/errors/read";
import { countPendingAdvances } from "@/modules/advances/server/service";
import { countPendingCorrections } from "@/modules/corrections/server/service";
import { countAwaitingHr } from "@/modules/requests/server/review";
import { countPendingExpenses } from "@/modules/expenses/server/service";
import { countPendingLeaves } from "@/modules/leave/server/service";
import type { Role } from "@/types";
import type { Badges, NotificationRow, WaitingItem } from "../types";

type Who = { uid: string; role: Role };
const col = () => adminDb().collection("notifications");

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Things waiting for this person, worked out from live data. */
export async function getWaiting({ uid, role }: Who): Promise<WaitingItem[]> {
  const db = adminDb();
  const out: WaitingItem[] = [];

  if (role === "admin") {
    const [expenses, leaves, advances, signIns] = await Promise.all([
      countPendingExpenses(),
      countPendingLeaves(),
      countPendingAdvances(),
      db.collection("pendingRequests").count().get().then((s) => s.data().count),
    ]);
    if (signIns > 0) out.push({ text: `${plural(signIns, "person is", "people are")} waiting for sign-in approval`, href: "/admin/employees", count: signIns });
    if (expenses > 0) out.push({ text: `${plural(expenses, "expense claim", "expense claims")} waiting for approval`, href: "/admin/requests", count: expenses });
    if (leaves > 0) out.push({ text: `${plural(leaves, "leave request", "leave requests")} waiting for approval`, href: "/admin/requests", count: leaves });
    const errors = await countRecentErrors();
    if (errors > 0) out.push({ text: `${plural(errors, "error", "errors")} in the system in the last 24 hours`, href: "/admin/system", count: errors });
    const fixes = await countPendingCorrections({ uid, role });
    if (fixes > 0) out.push({ text: `${plural(fixes, "clock-out correction", "clock-out corrections")} waiting`, href: "/admin/requests", count: fixes });
    if (advances > 0) out.push({ text: `${plural(advances, "salary advance", "salary advances")} waiting for approval`, href: "/admin/requests", count: advances });
  } else {
    if (role === "hr") {
      const signIns = (await db.collection("pendingRequests").count().get()).data().count;
      if (signIns > 0) out.push({ text: `${plural(signIns, "person is", "people are")} waiting for sign-in approval`, href: "/admin/employees", count: signIns });
      const fixes = await countPendingCorrections({ uid, role });
      if (fixes > 0) out.push({ text: `${plural(fixes, "clock-out correction", "clock-out corrections")} waiting for you`, href: "/admin/requests", count: fixes });
      const toReview = await countAwaitingHr(uid);
      if (toReview > 0) out.push({ text: `${plural(toReview, "request is", "requests are")} waiting for your review`, href: "/admin/requests", count: toReview });
    }
    // Still clocked in from an earlier day: needs a correction.
    const active = await db.collection("activeSessions").doc(uid).get();
    const since = active.data()?.clockInAt?.toDate?.() as Date | undefined;
    if (since && istDateKey(since) !== istDateKey(new Date())) {
      out.push({ text: "You are still clocked in from an earlier day. Clock out, then ask HR or an admin to correct it.", href: "/dashboard", count: 1 });
    }
  }
  return out;
}

/** The numbers for the red badges: waiting items plus unread messages. */
export async function getBadges(who: Who): Promise<Badges> {
  const [waiting, unread] = await Promise.all([getWaiting(who), col().where("uid", "==", who.uid).where("read", "==", false).limit(50).get()]);
  const byHref: Record<string, number> = {};
  let total = 0;
  for (const w of waiting) {
    byHref[w.href] = (byHref[w.href] ?? 0) + w.count;
    total += w.count;
  }
  for (const d of unread.docs) {
    const area = String(d.data().area ?? d.data().href ?? "/notifications");
    byHref[area] = (byHref[area] ?? 0) + 1;
    total += 1;
  }
  byHref["/notifications"] = total;
  return { total, byHref };
}

export async function getFeed(who: Who): Promise<{ waiting: WaitingItem[]; items: NotificationRow[] }> {
  const [waiting, snap] = await Promise.all([getWaiting(who), col().where("uid", "==", who.uid).limit(100).get()]);
  const items = snap.docs
    .map((d) => {
      const x = d.data();
      return { id: d.id, text: String(x.text ?? ""), href: String(x.href ?? "/notifications"), read: x.read === true, createdAt: tsToIso(x.createdAt) };
    })
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, 50);
  return { waiting, items };
}

export async function markAllRead(uid: string) {
  const snap = await col().where("uid", "==", uid).where("read", "==", false).limit(200).get();
  if (snap.empty) return;
  const batch = adminDb().batch();
  snap.docs.forEach((d) => batch.update(d.ref, { read: true }));
  await batch.commit();
}
