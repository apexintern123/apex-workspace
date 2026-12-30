// One-time launch reset: deletes test data and every account except the two kept admins.
//
//   node --env-file=.env.local scripts/reset-for-launch.mjs                 -> DRY RUN, only prints what would go
//   node --env-file=.env.local scripts/reset-for-launch.mjs --execute --confirm=WIPE-EVERYTHING
//
// Kept: the admin accounts listed in KEEP_IDS (their sign-in and profile), settings, holidays, the admin ID counter.
// Deleted: all other users (profile and Firebase sign-in), all attendance, requests, payroll, notifications, logs.
// The employee ID counter restarts at EMP-001. A full backup is taken automatically before anything is deleted.
import { spawnSync } from "node:child_process";
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

// Karan (ADMIN-001), the Apex intern admin (ADMIN-002), and the two directors Aniket (EMP-004) and Rohan (EMP-008).
const KEEP_IDS = ["ADMIN-001", "ADMIN-002", "EMP-004", "EMP-008"];
const WIPE = [
  "pendingRequests", "attendance", "activeSessions", "attendanceEvents", "auditLogs", "blockedEmails",
  "expenses", "leaves", "advances", "corrections", "notifications", "payrollRuns", "errorLogs", "offerLetters", "onboarding", "onboardingDocs",
];
const execute = process.argv.includes("--execute") && process.argv.includes("--confirm=WIPE-EVERYTHING");
if (process.argv.includes("--execute") && !execute) {
  console.error("Refusing: add --confirm=WIPE-EVERYTHING to really delete.");
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});
const db = getFirestore();
const auth = getAuth();

const users = (await db.collection("users").get()).docs;
const keep = users.filter((d) => KEEP_IDS.includes(d.data().employeeId));
if (keep.length !== KEEP_IDS.length) {
  console.error(`Expected to find ${KEEP_IDS.join(", ")}, found ${keep.length}. Stopping, nothing changed.`);
  process.exit(1);
}
const keepUids = new Set(keep.map((d) => d.id));
const dropUsers = users.filter((d) => !keepUids.has(d.id));
const idDocs = (await db.collection("employeeIds").get()).docs;
const dropIds = idDocs.filter((d) => !keepUids.has(d.data().uid));
const authUsers = [];
let page;
do {
  page = await auth.listUsers(1000, page?.pageToken);
  authUsers.push(...page.users);
} while (page.pageToken);
const dropAuth = authUsers.filter((u) => !keepUids.has(u.uid));

console.log(execute ? "EXECUTING" : "DRY RUN (nothing is deleted)");
console.log("Keeping:", keep.map((d) => `${d.data().name} (${d.data().employeeId})`).join(", "));
console.log("Delete user profiles:", dropUsers.map((d) => `${d.data().name} (${d.data().employeeId})`).join(", ") || "none");
console.log(`Delete ${dropIds.length} employeeIds, ${dropAuth.length} Firebase sign-in accounts`);
const counts = {};
for (const name of WIPE) counts[name] = (await db.collection(name).get()).size;
console.log("Delete collections:", counts);
console.log("Reset counter employeeId -> starts again at EMP-001 (adminId counter kept)");
console.log("Kept untouched: settings, holidays");
if (!execute) process.exit(0);

console.log("\nTaking a backup first...");
const b = spawnSync(process.execPath, ["scripts/backup.mjs"], { stdio: "inherit", env: process.env });
if (b.status !== 0) { console.error("Backup failed, stopping. Nothing was deleted."); process.exit(1); }

async function deleteDocs(refs) {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = db.batch();
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }
}
for (const name of WIPE) await deleteDocs((await db.collection(name).get()).docs.map((d) => d.ref));
await deleteDocs(dropUsers.map((d) => d.ref));
await deleteDocs(dropIds.map((d) => d.ref));
if (dropAuth.length) await auth.deleteUsers(dropAuth.map((u) => u.uid));
await db.collection("counters").doc("employeeId").set({ next: 1 });
await db.collection("counters").doc("offerId").set({ next: 1 });
console.log("Done. Sign in with an admin account first.");
