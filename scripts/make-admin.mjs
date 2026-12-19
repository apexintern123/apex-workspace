// One-time setup: turns an account that has already signed in with Google into the first administrator.
// Usage: npm run make-admin -- someone@gmail.com [EMPLOYEE-ID] [--force]
import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const force = process.argv.includes("--force");
const email = args[0]?.trim().toLowerCase();
const employeeId = (args[1] ?? "ADMIN-001").toUpperCase();

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

if (!email) fail("Usage: npm run make-admin -- someone@gmail.com [EMPLOYEE-ID]");
if (!/^[A-Z0-9-]{2,20}$/.test(employeeId)) fail("Employee ID must be 2 to 20 letters, numbers or hyphens.");

for (const key of ["FIREBASE_ADMIN_PROJECT_ID", "FIREBASE_ADMIN_CLIENT_EMAIL", "FIREBASE_ADMIN_PRIVATE_KEY"]) {
  if (!process.env[key]) fail(`Missing ${key} in .env.local`);
}

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(/\\n/g, "\n"),
  }),
});
const auth = getAuth();
const db = getFirestore();

let user;
try {
  user = await auth.getUserByEmail(email);
} catch (e) {
  if (e?.code === "auth/user-not-found") {
    fail(`${email} has not signed in yet. Open the app, click "Continue with Google" with that account once, then run this again.`);
  }
  fail(`Could not reach Firebase: ${e?.message ?? e}`);
}

const existingAdmins = await db.collection("users").where("role", "==", "admin").where("employmentStatus", "==", "active").get();
if (!existingAdmins.empty && !force) {
  fail("An active admin already exists. Approve new people from the Employees page, or re-run with --force.");
}

const userRef = db.collection("users").doc(user.uid);
const idRef = db.collection("employeeIds").doc(employeeId);
const pendingRef = db.collection("pendingRequests").doc(user.uid);

await db.runTransaction(async (tx) => {
  const [existing, idDoc] = await Promise.all([tx.get(userRef), tx.get(idRef)]);
  if (existing.exists) throw new Error("This account is already an employee.");
  if (idDoc.exists) throw new Error(`Employee ID ${employeeId} is already in use.`);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  tx.set(userRef, {
    uid: user.uid,
    employeeId,
    name: user.displayName || email,
    email,
    phone: "",
    role: "admin",
    designation: "Administrator",
    department: "Administration",
    joiningDate: today,
    employmentStatus: "active",
    hourlyRate: null,
    monthlySalary: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  tx.set(idRef, { uid: user.uid });
  tx.delete(pendingRef);
  tx.set(db.collection("auditLogs").doc(), {
    action: "FIRST_ADMIN_CREATED",
    targetUid: user.uid,
    performedBy: "setup-script",
    detail: { employeeId },
    createdAt: FieldValue.serverTimestamp(),
  });
}).catch((e) => fail(e.message));

await auth.setCustomUserClaims(user.uid, { role: "admin" });
console.log(`\nDone. ${email} is now an administrator (${employeeId}). Reload the app.\n`);
