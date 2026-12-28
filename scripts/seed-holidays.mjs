// Loads a holiday list (JSON of [date, name]) into Firestore. Run: node --env-file=.env.local scripts/seed-holidays.mjs scripts/holidays-2027.json
import { readFileSync } from "node:fs";
import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});
const list = JSON.parse(readFileSync(process.argv[2], "utf8"));
const db = getFirestore();
const batch = db.batch();
for (const [date, name] of list) batch.set(db.collection("holidays").doc(date), { date, name, updatedBy: "seed", updatedAt: FieldValue.serverTimestamp() });
await batch.commit();
console.log(`Saved ${list.length} holidays.`);
