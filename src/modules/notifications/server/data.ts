import { FieldValue } from "firebase-admin/firestore";

/** The data for one stored notification. `area` is the menu item whose badge it counts toward. */
export function notificationData(uid: string, text: string, href: string, area?: string) {
  return { uid, text, href, area: area ?? href.split("?")[0], read: false, createdAt: FieldValue.serverTimestamp() };
}
