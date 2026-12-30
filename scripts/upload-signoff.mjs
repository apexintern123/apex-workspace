// Uploads the director's signature, stamp and company seal to the database (settings/signoff),
// so salary slips and offer letters can carry them without the images ever being committed to git.
//
//   node --env-file=.env.local scripts/upload-signoff.mjs
//
// Reads these three PNGs (transparent background) from the git-ignored private-assets folder:
//   admin-signature.png, director-stamp.png, company-seal.png
// Run it again any time the images change.
import { readFileSync } from "node:fs";
import path from "node:path";
import { cert, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const dir = path.join(process.cwd(), "private-assets");
const read = (f) => {
  const buf = readFileSync(path.join(dir, f));
  if (buf.subarray(0, 4).toString("latin1") !== "\x89PNG") throw new Error(`${f} is not a PNG`);
  return buf.toString("base64");
};
const data = { signature: read("admin-signature.png"), stamp: read("director-stamp.png"), seal: read("company-seal.png") };

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});
await getFirestore().collection("settings").doc("signoff").set({ ...data, updatedAt: FieldValue.serverTimestamp() });
console.log("Saved settings/signoff:", Object.entries(data).map(([k, v]) => `${k} ${Math.round((v.length * 3) / 4 / 1024)} KB`).join(", "));
