/**
 * End-to-end checks of the server logic against a local Firestore emulator (no production data is touched).
 * Run:  npm run test:flows     (needs Java; downloads the emulator once)
 * A normal `npm test` skips this file.
 */
import { generateKeyPairSync } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// No real Firebase Auth in tests: sign-in account calls are recorded instead.
const authCalls: string[] = [];
vi.mock("@/lib/firebase/admin", async (orig) => ({
  ...(await orig<typeof import("@/lib/firebase/admin")>()),
  adminAuth: () => ({
    revokeRefreshTokens: async (uid: string) => void authCalls.push(`revoke:${uid}`),
    deleteUser: async (uid: string) => void authCalls.push(`delete:${uid}`),
    setCustomUserClaims: async () => undefined,
  }),
}));

const emulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const d = emulator ? describe : describe.skip;

const todayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

d("server flows (emulator)", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let db: any;
  const ADMIN = { uid: "admin1", name: "Karan", role: "admin" as const };
  const HR = { uid: "hr1", name: "Pratiksha", role: "hr" as const };
  const WORKER = "w1";
  const NEWBIE = "w2";

  beforeAll(async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    process.env.FIREBASE_ADMIN_PROJECT_ID = "demo-apex";
    process.env.FIREBASE_ADMIN_CLIENT_EMAIL = "test@demo-apex.iam.gserviceaccount.com";
    process.env.FIREBASE_ADMIN_PRIVATE_KEY = privateKey.replace(/\n/g, "\\n");
    db = (await import("@/lib/firebase/admin")).adminDb();
    const user = (uid: string, role: string, over: Record<string, unknown> = {}) =>
      db.collection("users").doc(uid).set({ name: uid.toUpperCase(), email: `${uid}@x.com`, role, employmentStatus: "active", employeeId: `EMP-${uid}`, joiningDate: "2026-01-01", monthlySalary: 20_000, ...over });
    await user(ADMIN.uid, "admin", { monthlySalary: null });
    await user(HR.uid, "hr");
    await user(WORKER, "worker", { advanceOpenFromStart: true });
    await user(NEWBIE, "worker", { joiningDate: todayKey() });
  });

  it("an expense goes to HR first, HR recommends, the admin decides", async () => {
    const { createExpense, decideExpense, listPendingExpenses } = await import("@/modules/expenses/server/service");
    const { reviewRequest } = await import("@/modules/requests/server/review");
    await createExpense(WORKER, { amount: 450, date: todayKey(), category: "Food", note: "Lunch with client" });
    const [item] = await listPendingExpenses();
    expect(item.hr.stage).toBe("pending");

    await reviewRequest("expenses", item.id, HR, true, "Fine");
    const [reviewed] = await listPendingExpenses();
    expect(reviewed.hr.stage).toBe("recommended");
    expect(reviewed.hr.byName).toBe("Pratiksha");

    await decideExpense(ADMIN.uid, item.id, "approve");
    expect(await listPendingExpenses()).toHaveLength(0);
    const note = await db.collection("notifications").where("uid", "==", WORKER).get();
    expect(note.docs.some((n: { data: () => { text: string } }) => /expense claim of .* was approved/.test(n.data().text))).toBe(true);
    await expect(decideExpense(ADMIN.uid, item.id, "reject")).rejects.toThrow(/already decided/);
  });

  it("HR's own request skips HR and cannot be reviewed by them", async () => {
    const { createLeave, listPendingLeaves } = await import("@/modules/leave/server/service");
    const { reviewRequest } = await import("@/modules/requests/server/review");
    await createLeave(HR.uid, { from: todayKey(), to: todayKey(), reason: "Personal work" });
    const own = (await listPendingLeaves()).find((l) => l.uid === HR.uid)!;
    expect(own.hr.stage).toBe("skipped");
    await expect(reviewRequest("leaves", own.id, HR, true, "")).rejects.toThrow(/admin reviews HR/i);
  });

  it("a decline keeps the reason for the admin to read", async () => {
    const { createLeave, listPendingLeaves } = await import("@/modules/leave/server/service");
    const { reviewRequest } = await import("@/modules/requests/server/review");
    const day = new Date(Date.now() + 5 * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    await createLeave(WORKER, { from: day, to: day, reason: "Trip" });
    const item = (await listPendingLeaves()).find((l) => l.uid === WORKER)!;
    await reviewRequest("leaves", item.id, HR, false, "Busy week, three others are off");
    const after = (await listPendingLeaves()).find((l) => l.id === item.id)!;
    expect(after.hr.stage).toBe("declined");
    expect(after.hr.note).toMatch(/three others/);
    expect(after.status).toBe("pending"); // still waiting for the admin
  });

  it("advances: new joiners are blocked, the team can ask up to one salary, cut from next month", async () => {
    const { advanceEligibility, createAdvance, decideAdvance, listPendingAdvances, advanceDeductionsForMonth } = await import("@/modules/advances/server/service");
    const { deductionMonth } = await import("@/modules/advances/rules");
    expect((await advanceEligibility(NEWBIE)).ok).toBe(false);
    await expect(createAdvance(NEWBIE, { amount: 1000, reason: "Medical" })).rejects.toThrow(/3 months/);

    expect((await advanceEligibility(WORKER)).max).toBe(20_000);
    await expect(createAdvance(WORKER, { amount: 25_000, reason: "Too much" })).rejects.toThrow(/up to/);
    await createAdvance(WORKER, { amount: 5_000, reason: "Medical" });
    await expect(createAdvance(WORKER, { amount: 1_000, reason: "Another" })).rejects.toThrow(/already have an advance/);

    const [adv] = await listPendingAdvances();
    await decideAdvance(ADMIN.uid, adv.id, "approve");
    const month = deductionMonth(todayKey());
    expect((await advanceDeductionsForMonth(month)).get(WORKER)).toBe(5_000);
    expect((await advanceEligibility(WORKER)).ok).toBe(false); // last one not cut yet
  });

  it("clock-in needs a to-do list and clock-out needs every task marked", async () => {
    const { clockIn, clockOut } = await import("@/modules/attendance/server/service");
    const w = { uid: NEWBIE, name: "W2", employeeId: "EMP-w2" };
    await clockIn(w, { tasks: ["Call 3 clients about quotes", "Send the pending quotation today"] });
    await expect(clockOut(w, { done: [true], extra: "", note: "" })).rejects.toThrow(/every task/);
    await expect(clockOut(w, { done: [true, false], extra: "", note: "" })).rejects.toThrow(/short note/);
    await clockOut(w, { done: [true, false], extra: "Fixed a router", note: "Client was away" });
    const snap = await db.collection("attendance").where("uid", "==", NEWBIE).get();
    const row = snap.docs[0].data();
    expect(row.tasks).toEqual([{ text: "Call 3 clients about quotes", done: true }, { text: "Send the pending quotation today", done: false }]);
    expect(row.extraWork).toBe("Fixed a router");
    expect(row.endNote).toBe("Client was away");
    await db.collection("attendance").doc(snap.docs[0].id).delete();
  });

  it("a forgotten clock-out is closed and flagged, corrected by HR, and the waiver sticks", async () => {
    const { settleStaleSession } = await import("@/modules/attendance/server/service");
    const { createCorrection, decideCorrection, listPendingCorrections, listMissedToFix } = await import("@/modules/corrections/server/service");
    const { Timestamp } = await import("firebase-admin/firestore");
    const yesterdayIn = new Date(Date.now() - 24 * 3600 * 1000);
    yesterdayIn.setUTCHours(4, 0, 0, 0); // 9:30 am IST, yesterday-ish (still before today's IST date at the time of running? ensure with check below)
    const att = db.collection("attendance").doc("a1");
    const dateKey = yesterdayIn.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    expect(dateKey < todayKey()).toBe(true);
    await att.set({ uid: WORKER, employeeId: "EMP-w1", clockInAt: Timestamp.fromDate(yesterdayIn), clockOutAt: null, durationSeconds: null, status: "WORKING", dateKey });
    await db.collection("activeSessions").doc(WORKER).set({ uid: WORKER, attendanceId: "a1", clockInAt: Timestamp.fromDate(yesterdayIn) });

    expect(await settleStaleSession(WORKER)).toBe(true);
    const settled = (await att.get()).data();
    expect(settled.status).toBe("INCOMPLETE");
    expect(settled.missedClockOut).toBe(true);
    expect((await db.collection("activeSessions").doc(WORKER).get()).exists).toBe(false);
    expect(await settleStaleSession(WORKER)).toBe(false); // nothing left to settle

    expect(await listMissedToFix(WORKER)).toEqual([{ id: "a1", dateKey }]);
    await expect(createCorrection(WORKER, { attendanceId: "a1", clockOut: "08:00", note: "Left early" })).rejects.toThrow(/after you clocked in/);
    await createCorrection(WORKER, { attendanceId: "a1", clockOut: "18:30", note: "Forgot to tap out" });
    await expect(createCorrection(WORKER, { attendanceId: "a1", clockOut: "18:45", note: "Again" })).rejects.toThrow(/already sent/);

    const [pending] = await listPendingCorrections(HR);
    await decideCorrection(HR, pending.id, "approve", "Confirmed with team lead", true);
    const fixed = (await att.get()).data();
    expect(fixed.status).toBe("COMPLETED");
    expect(fixed.clockOutAt).toBeTruthy();
    expect(fixed.penaltyWaived).toBe(true);
    expect(fixed.missedClockOut).toBe(true); // stays on record
    expect(await listMissedToFix(WORKER)).toEqual([]);
  });

  it("HR cannot decide their own correction, an admin can", async () => {
    const { createCorrection, decideCorrection, listPendingCorrections } = await import("@/modules/corrections/server/service");
    const { Timestamp } = await import("firebase-admin/firestore");
    const when = new Date(Date.now() - 48 * 3600 * 1000);
    when.setUTCHours(4, 0, 0, 0);
    await db.collection("attendance").doc("a2").set({
      uid: HR.uid, employeeId: "EMP-hr1", clockInAt: Timestamp.fromDate(when), clockOutAt: null, status: "INCOMPLETE", missedClockOut: true,
      dateKey: when.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }),
    });
    await createCorrection(HR.uid, { attendanceId: "a2", clockOut: "19:00", note: "Forgot" });
    expect(await listPendingCorrections(HR)).toHaveLength(0); // HR does not even see their own
    const [mine] = await listPendingCorrections(ADMIN);
    await expect(decideCorrection(HR, mine.id, "approve", "", false)).rejects.toThrow(/admin decides/i);
    await decideCorrection(ADMIN, mine.id, "approve", "", false);
    expect((await db.collection("attendance").doc("a2").get()).data().status).toBe("COMPLETED");
  });

  it("closing a month freezes it, marks paid, and can be reopened by an admin only path", async () => {
    const { closeMonth, markPaid, reopenMonth, getRun } = await import("@/modules/payroll/server/runs");
    const row = (uid: string, net: number) => ({
      uid, name: uid, employeeId: `EMP-${uid}`, active: true, flexible: false, salary: 20_000, workingDays: 26, payableDays: 26, halfDays: 0, paidLeaveDays: 0,
      unpaidLeaveDays: 0, lateSlots: 0, overtimeSlots: 0, missedCount: 0, missedPenalized: 0, missedPenalty: 0, earned: net, latePenalty: 0, overtime: 0, reimbursement: 0, advance: 0, net,
    });
    const rows = [row("w1", 20_000), row("w2", 15_000), row("w4", 0)];
    await expect(closeMonth(HR, todayKey().slice(0, 7), rows)).rejects.toThrow(/isn't over/);
    await expect(closeMonth(HR, "2026-11", [{ ...row("w3", 0), salary: null }])).rejects.toThrow(/no salary set/);

    await closeMonth(HR, "2026-11", rows);
    await expect(closeMonth(HR, "2026-11", rows)).rejects.toThrow(/already closed/);

    // later changes cannot alter it
    await db.collection("users").doc("w1").update({ monthlySalary: 99_999 });
    const { loadPayroll } = await import("@/modules/payroll/server/data");
    const frozen = await loadPayroll("2026-11");
    expect(frozen.run).not.toBeNull();
    expect(frozen.rows?.find((r) => r.uid === "w1")?.salary).toBe(20_000);

    await markPaid(HR, "2026-11", "2026-12-01", "upi", "w1");
    await markPaid(HR, "2026-11", "2026-12-02", "bank"); // everyone with pay due and not yet marked
    await expect(markPaid(HR, "2026-11", "2026-12-02", "bank")).rejects.toThrow(/already marked/);
    const run = await getRun("2026-11");
    expect(run?.paid.w1).toMatchObject({ date: "2026-12-01", mode: "upi" }); // the earlier mark is kept
    expect(run?.paid.w2).toMatchObject({ date: "2026-12-02", mode: "bank" });
    expect(run?.paid.w4).toBeUndefined(); // zero net, nothing to pay

    await reopenMonth(ADMIN, "2026-11");
    expect(await getRun("2026-11")).toBeNull();
    await expect(markPaid(HR, "2026-11", "2026-12-02", "bank")).rejects.toThrow(/Close the month first/);
  });

  it("holidays can be saved, listed by year and removed", async () => {
    const { saveHoliday, listHolidays, removeHoliday } = await import("@/modules/holidays/server/service");
    await saveHoliday(HR.uid, "2027-01-26", "Republic Day");
    await saveHoliday(HR.uid, "2027-03-10", "Eid");
    expect((await listHolidays("2027")).map((h) => h.date)).toEqual(["2027-01-26", "2027-03-10"]);
    expect(await listHolidays("2028")).toEqual([]);
    await removeHoliday(HR.uid, "2027-03-10");
    await expect(removeHoliday(HR.uid, "2027-03-10")).rejects.toThrow(/not found/);
  });

  it("offer letters: HR drafts, admin signs and locks, a new version replaces the old", async () => {
    const { createOffer, updateOffer, issueOffer, reviseOffer, getOffer, deleteOffer } = await import("@/modules/offers/server/service");
    const sig = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const f = { candidateName: "Asha Rao", email: "asha@example.com", designation: "Engineer", department: "Sales" as const, workLocation: "Surat", reportingTo: "", employmentType: "fulltime" as const, internshipMonths: 0, monthlySalary: 25_000, joiningDate: "2027-01-05", workingHours: "9 to 6", probationMonths: 3, noticeDays: 30 };
    const id = await createOffer(HR, f);
    expect((await getOffer(id))?.refNo).toMatch(/^OFR-\d{3}$/);
    await updateOffer(HR, id, { ...f, monthlySalary: 27_000 });
    expect((await getOffer(id))?.monthlySalary).toBe(27_000);

    await issueOffer(ADMIN, id);
    const issued = await getOffer(id);
    expect(issued?.status).toBe("issued");
    expect(issued?.issuedByName).toBe("Karan");
    await expect(updateOffer(HR, id, f)).rejects.toThrow(/locked/);
    await expect(issueOffer(ADMIN, id)).rejects.toThrow(/already issued/);
    await expect(deleteOffer(HR, id)).rejects.toThrow(/administrator/);

    const v2 = await reviseOffer(HR, id);
    expect(await reviseOffer(HR, id)).toBe(v2); // no duplicate drafts
    expect((await getOffer(v2))?.version).toBe(2);
    await updateOffer(HR, v2, { ...f, monthlySalary: 30_000 });
    await issueOffer(ADMIN, v2);
    expect((await getOffer(id))?.status).toBe("superseded");
    expect((await getOffer(v2))?.status).toBe("issued");
    expect((await getOffer(id))?.monthlySalary).toBe(27_000); // the old letter keeps its figures

    // deleting the newer version puts the older one back in force; only an admin may delete an issued letter
    await expect(deleteOffer(HR, v2)).rejects.toThrow(/administrator/);
    await deleteOffer(ADMIN, v2);
    expect(await getOffer(v2)).toBeNull();
    expect((await getOffer(id))?.status).toBe("issued");
    await deleteOffer(ADMIN, id);
    expect(await getOffer(id)).toBeNull();
  });

  it("onboarding: details, offer signing, documents, terms and quiz, then approval", async () => {
    const svc = await import("@/modules/onboarding/server/service");
    const { QUIZ_ANSWERS } = await import("@/modules/onboarding/server/answers");
    const { createOffer, issueOffer } = await import("@/modules/offers/server/service");
    const { approveRequest } = await import("@/modules/employees/server/service");
    const sig = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const uid = "p1";
    const email = "newbie@x.com";
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]).toString("base64");
    const good = { fullName: "Newbie Kumar", phone: "9876543210", dateOfBirth: "2000-01-01", address: "1 Main Road, Surat", aadhaarAddress: "1 Main Road, Surat", motherName: "Mom", motherPhone: "9876500000", fatherName: "Dad", fatherPhone: "9876500001",
      hasBank: "yes", experience: "experienced", bankName: "HDFC", bankAccount: "123456789012", ifsc: "hdfc0001234" };

    // an offer letter written for this email, issued by the admin
    const offerId = await createOffer(HR, { candidateName: "Newbie Kumar", email, designation: "Engineer", department: "Sales" as const, workLocation: "Surat", reportingTo: "Karan", employmentType: "fulltime" as const, internshipMonths: 0, monthlySalary: 20_000, joiningDate: "2027-01-05", workingHours: "9 to 6", probationMonths: 3, noticeDays: 30 });
    await issueOffer(ADMIN, offerId);
    expect(await svc.offerForEmail("someone-else@x.com")).toBeNull(); // letters are matched by email only
    expect((await svc.offerForEmail(email.toUpperCase()))?.id).toBe(offerId);

    expect((await svc.getOnboarding(uid, email)).step).toBe("details");
    await expect(svc.saveDetails(uid, { ...good, phone: "123" })).rejects.toThrow();
    await svc.saveDetails(uid, good);
    let v = await svc.getOnboarding(uid, email);
    expect(v.step).toBe("offer");
    expect(v.details?.ifsc).toBe("HDFC0001234"); // normalised to capitals

    await svc.signOffer(uid, email, sig);
    await expect(svc.signOffer(uid, email, sig)).rejects.toThrow(/already signed/);
    v = await svc.getOnboarding(uid, email);
    expect(v.step).toBe("documents");
    expect(v.offer?.signed).toBe(true);

    await expect(svc.saveDocument(uid, "aadhaar", "a.jpg", "image/jpeg", Buffer.from("not an image").toString("base64"))).rejects.toThrow(/valid photo or PDF/);
    await expect(svc.saveDocument(uid, "aadhaar", "a.jpg", "image/jpeg", Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(800 * 1024)]).toString("base64"))).rejects.toThrow(/too big/);
    await expect(svc.saveDocument(uid, "passport", "a.jpg", "image/jpeg", jpeg)).rejects.toThrow(/Unknown document/);
    await expect(svc.confirmDocuments(uid)).rejects.toThrow(/Still needed/);
    for (const k of ["aadhaar", "pan", "photo", "bank"]) await svc.saveDocument(uid, k, `${k}.jpg`, "image/jpeg", jpeg);
    // someone who has worked before must upload the previous-job papers or explain why they can't
    await expect(svc.confirmDocuments(uid)).rejects.toThrow(/Previous job: offer letter/);
    await expect(svc.saveMissingReason(uid, "aadhaar", "I lost my Aadhaar card")).rejects.toThrow(/previous-job/);
    await expect(svc.saveMissingReason(uid, "prev_salary", "lost")).rejects.toThrow(/at least/);
    await svc.saveMissingReason(uid, "prev_offer", "The company closed down, no letter given");
    await svc.saveMissingReason(uid, "prev_experience", "Misplaced it, will ask HR to reissue");
    await svc.saveMissingReason(uid, "prev_salary", "Paid in cash, never got a slip");
    await svc.saveDocument(uid, "prev_salary", "slip.jpg", "image/jpeg", jpeg); // uploading later replaces the reason
    expect((await svc.getOnboarding(uid, email)).missingDocs.prev_salary).toBeUndefined();
    expect((await svc.getOnboarding(uid, email)).missingDocs.prev_offer).toMatch(/closed down/);
    await svc.confirmDocuments(uid);
    expect((await svc.getOnboarding(uid, email)).step).toBe("terms");

    await expect(svc.submitQuiz(uid, QUIZ_ANSWERS)).rejects.toThrow(/accept the terms/);
    await svc.acceptTerms(uid);
    expect((await svc.getOnboarding(uid, email)).step).toBe("quiz");
    const wrong = QUIZ_ANSWERS.map((a, i) => (i === 0 ? (a + 1) % 3 : a));
    expect(await svc.submitQuiz(uid, wrong)).toEqual({ passed: false });
    v = await svc.getOnboarding(uid, email);
    expect(v.step).toBe("terms"); // must read again
    expect(v.failedAttempts).toBe(1);
    await svc.acceptTerms(uid);
    expect(await svc.submitQuiz(uid, QUIZ_ANSWERS)).toEqual({ passed: true });
    expect((await svc.getOnboarding(uid, email)).step).toBe("waiting");
    await expect(svc.saveDetails(uid, good)).rejects.toThrow(/already with the administrators/);
    expect(await svc.countSubmitted()).toBe(1);

    // not finished = cannot be approved
    await db.collection("pendingRequests").doc("p2").set({ uid: "p2", name: "Half Done", email: "half@x.com" });
    await svc.getOnboarding("p2", "half@x.com");
    await expect(approveRequest(ADMIN.uid, "p2", { role: "worker", department: "Sales", designation: "" })).rejects.toThrow(/finished onboarding/);

    // finished = can be approved; their details move onto the profile
    await db.collection("pendingRequests").doc(uid).set({ uid, name: "Google Name", email });
    await approveRequest(ADMIN.uid, uid, { role: "worker", department: "Field Sales", designation: "Field Sales Executive" }).catch(() => null); // the sign-in claims step needs real Firebase Auth
    const user = (await db.collection("users").doc(uid).get()).data();
    expect(user?.name).toBe("Newbie Kumar");
    expect([user?.department, user?.designation]).toEqual(["Field Sales", "Field Sales Executive"]);

    // someone approved before their letter existed can still see it, and sign it from their Profile
    const { myOffer, signMyOffer } = await import("@/modules/offers/server/mine");
    expect(await myOffer("nobody@x.com")).toBeNull();
    expect(await myOffer(email)).toMatchObject({ id: offerId, signed: true }); // signed during onboarding
    await expect(signMyOffer(uid, email, "data:image/png;base64,AAAA")).rejects.toThrow(/already signed/);
    const lateId = await createOffer(HR, { candidateName: "Late Letter", email: "late@x.com", designation: "", department: "Sales" as const, workLocation: "Surat", reportingTo: "", employmentType: "fulltime" as const, internshipMonths: 0, monthlySalary: 20_000, joiningDate: "2027-01-05", workingHours: "9 to 6", probationMonths: 3, noticeDays: 30 });
    await issueOffer(ADMIN, lateId);
    expect(await myOffer("late@x.com")).toMatchObject({ id: lateId, signed: false });
    await expect(signMyOffer(uid, "nobody@x.com", "data:image/png;base64,AAAA")).rejects.toThrow(/no offer letter/);
    await signMyOffer(uid, "late@x.com", "data:image/png;base64,AAAA");
    expect(await myOffer("late@x.com")).toMatchObject({ id: lateId, signed: true });

    // an admin can switch someone to "no bank account yet" and back, and the numbers never reach the audit log
    const { setBankDetails, getBankDetails } = await import("@/modules/employees/server/service");
    await expect(setBankDetails(ADMIN.uid, uid, { hasBank: "no", noBankReason: "soon" })).rejects.toThrow();
    await setBankDetails(ADMIN.uid, uid, { hasBank: "no", noBankReason: "Opening an account next week" });
    expect(await getBankDetails(uid)).toMatchObject({ hasBank: "no", bankAccount: "", noBankReason: "Opening an account next week" });
    await setBankDetails(ADMIN.uid, uid, { hasBank: "yes", bankName: "SBI", bankAccount: "987654321098", ifsc: "sbin0001234" });
    expect(await getBankDetails(uid)).toMatchObject({ hasBank: "yes", bankName: "SBI", ifsc: "SBIN0001234", noBankReason: "" });
    expect(((await db.collection("users").doc(uid).get()).data()?.onboardingDetails as Record<string, string>).bankAccount).toBe("987654321098");
    const logs = (await db.collection("auditLogs").where("action", "==", "BANK_DETAILS_UPDATED").get()).docs.map((d: { data: () => unknown }) => JSON.stringify(d.data()));
    expect(logs.length).toBe(2);
    expect(logs.join("")).not.toContain("987654321098");
    expect(user?.phone).toBe("9876543210");
    expect(user?.employmentStatus).toBe("active");

    // staff can send a submitted person back
    const uid3 = "p3";
    await svc.getOnboarding(uid3, "p3@x.com");
    await db.collection("onboarding").doc(uid3).update({ status: "submitted", details: good });
    await svc.requestChanges(HR, uid3, "Aadhaar photo is blurry");
    const back = await svc.getOnboarding(uid3, "p3@x.com");
    expect(back.step).toBe("fix");
    expect(back.changesNote).toMatch(/blurry/);
    await svc.deleteOnboarding(uid3);
    expect((await db.collection("onboarding").doc(uid3).get()).exists).toBe(false);
  });

  it("deleting a person removes their data but not admins, themselves, or closed payroll", async () => {
    const { deleteEmployee } = await import("@/modules/employees/server/service");
    const { Timestamp } = await import("firebase-admin/firestore");
    const gone = "del1";
    await db.collection("users").doc(gone).set({ name: "Leaver", email: "leaver@x.com", role: "worker", employmentStatus: "active", employeeId: "EMP-del1" });
    await db.collection("employeeIds").doc("EMP-del1").set({ uid: gone });
    await db.collection("attendance").doc("del-a").set({ uid: gone, employeeId: "EMP-del1", clockInAt: Timestamp.now(), status: "COMPLETED", dateKey: todayKey() });
    await db.collection("attendanceEvents").doc("del-e").set({ employeeId: "EMP-del1", eventType: "CLOCK_IN" });
    await db.collection("leaves").doc("del-l").set({ uid: gone });
    await db.collection("notifications").doc("del-n").set({ uid: gone, text: "hi" });
    await db.collection("onboarding").doc(gone).set({ status: "submitted" });
    await db.collection("onboardingDocs").doc(`${gone}__pan`).set({ uid: gone, key: "pan" });
    await db.collection("payrollRuns").doc("2020-01").set({ month: "2020-01", keep: true });

    await expect(deleteEmployee(gone, gone)).rejects.toThrow(/your own account/);
    await expect(deleteEmployee(HR.uid, ADMIN.uid)).rejects.toThrow(/Administrators can't be deleted/);
    await expect(deleteEmployee(ADMIN.uid, "nobody")).rejects.toThrow(/not found/);

    await deleteEmployee(ADMIN.uid, gone);
    for (const [c, id] of [["users", gone], ["employeeIds", "EMP-del1"], ["attendance", "del-a"], ["attendanceEvents", "del-e"], ["leaves", "del-l"], ["notifications", "del-n"], ["onboarding", gone], ["onboardingDocs", `${gone}__pan`]]) {
      expect((await db.collection(c).doc(id).get()).exists, `${c}/${id}`).toBe(false);
    }
    expect((await db.collection("payrollRuns").doc("2020-01").get()).exists).toBe(true);
    expect(authCalls).toContain(`delete:${gone}`);
    const log = await db.collection("auditLogs").where("action", "==", "EMPLOYEE_DELETED").where("targetUid", "==", gone).get();
    expect(log.size).toBe(1);
    expect(log.docs[0].data().detail.email).toBe("leaver@x.com");
  });

  it("badges: HR sees what waits for review, errors are grouped by message", async () => {
    const { getWaiting } = await import("@/modules/notifications/server/service");
    const { createExpense } = await import("@/modules/expenses/server/service");
    await createExpense(WORKER, { amount: 100, date: todayKey(), category: "Food", note: "Tea for visitors" });
    const waiting = await getWaiting({ uid: HR.uid, role: "hr" });
    expect(waiting.some((w) => /waiting for your review/.test(w.text))).toBe(true);

    const { logServerError } = await import("@/lib/errors/log");
    const { listOpenErrors, clearErrors } = await import("@/lib/errors/read");
    await logServerError(new Error("boom"), "GET /x");
    await logServerError(new Error("boom"), "GET /x");
    const errs = await listOpenErrors();
    expect(errs).toHaveLength(1);
    expect(errs[0].count).toBe(2);
    await clearErrors();
    expect(await listOpenErrors()).toHaveLength(0);
  });
});
