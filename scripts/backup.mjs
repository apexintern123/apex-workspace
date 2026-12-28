// Saves a copy of every collection as JSON files, outside the project folder.
// Run:  node --env-file=.env.local scripts/backup.mjs [folder]
// Default folder: <your home>/apex-backups/<date>. The files contain salaries and personal data: keep them private.
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { cert, initializeApp } from "firebase-admin/app";
import { Timestamp, getFirestore } from "firebase-admin/firestore";

const COLLECTIONS = [
  "users", "pendingRequests", "employeeIds", "attendance", "activeSessions", "attendanceEvents", "auditLogs", "settings",
  "blockedEmails", "counters", "expenses", "leaves", "advances", "corrections", "notifications", "holidays", "payrollRuns", "errorLogs", "offerLetters", "onboarding", "onboardingDocs",
];

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});
const db = getFirestore();

const day = new Date().toISOString().slice(0, 10);
const root = process.argv[2] ?? path.join(homedir(), "apex-backups");
const out = path.join(root, day);
mkdirSync(out, { recursive: true });

const plain = (v) => {
  if (v instanceof Timestamp) return v.toDate().toISOString();
  if (v instanceof Uint8Array) return Buffer.from(v).toString("base64"); // uploaded documents
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
};

let total = 0;
for (const name of COLLECTIONS) {
  const snap = await db.collection(name).get();
  const docs = snap.docs.map((d) => ({ id: d.id, ...plain(d.data()) }));
  writeFileSync(path.join(out, `${name}.json`), JSON.stringify(docs, null, 1));
  total += docs.length;
  console.log(`${name}: ${docs.length}`);
}
console.log(`Saved ${total} records to ${out}`);
