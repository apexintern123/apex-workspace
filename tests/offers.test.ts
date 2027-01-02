import { describe, expect, it, vi } from "vitest";
import type { OfferLetter } from "@/modules/offers/types";

vi.mock("server-only", () => ({}));

const sig = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const offer = (over: Partial<OfferLetter> = {}): OfferLetter => ({
  id: "o1", refNo: "OFR-001", version: 1, status: "draft", supersedes: null, createdByName: "HR", issuedAt: null, issuedByName: null,
  employeeSignature: null, employeeSignedAt: null, emailedAt: null, updatedAt: null, candidateName: "Asha Rao", email: "asha@example.com", designation: "Installation Engineer",
  department: "Technical Field Operation", workLocation: "Surat", reportingTo: "Karan, Pratiksha", employmentType: "fulltime", internshipMonths: 0, monthlySalary: 25_000, joiningDate: "2027-01-05",
  workingHours: "9:30 AM to 6:30 PM, Monday to Saturday", probationMonths: 3, noticeDays: 30, ...over,
});

describe("offer letter rules", () => {
  it("an internship needs a duration and drops probation and notice; a job needs a salary", async () => {
    const { offerSchema } = await import("@/lib/validation/offers");
    const base = { candidateName: "Asha Rao", email: "A@X.com", designation: "Marketing Intern", department: "Digital Marketing & Graphics", workLocation: "Surat", monthlySalary: 0, joiningDate: "2027-01-05", workingHours: "Flexible timings" };
    expect(offerSchema.safeParse({ ...base, employmentType: "internship", internshipMonths: 0 }).success).toBe(false);
    const ok = offerSchema.parse({ ...base, employmentType: "internship", internshipMonths: 3, probationMonths: 6, noticeDays: 30 });
    expect([ok.probationMonths, ok.noticeDays, ok.email]).toEqual([0, 0, "a@x.com"]);
    expect(offerSchema.safeParse({ ...base, employmentType: "fulltime", monthlySalary: 0, probationMonths: 3, noticeDays: 30 }).success).toBe(false);
    const job = offerSchema.parse({ ...base, employmentType: "fulltime", monthlySalary: 20000, probationMonths: 3, noticeDays: 30, internshipMonths: 5 });
    expect(job.internshipMonths).toBe(0);
  });

  it("the department must be one of the six, the designation is optional free text", async () => {
    const { offerSchema } = await import("@/lib/validation/offers");
    const { DEPARTMENTS } = await import("@/modules/offers/departments");
    expect([...DEPARTMENTS]).toEqual(["Sales", "Field Sales", "Technical Field Operation", "HR", "Digital Marketing & Graphics", "AI", "Director"]);
    const base = { candidateName: "Asha Rao", email: "a@x.com", workLocation: "Surat", monthlySalary: 20000, joiningDate: "2027-01-05", workingHours: "Fixed", employmentType: "fulltime" as const, probationMonths: 3, noticeDays: 30 };
    expect(offerSchema.safeParse({ ...base, department: "Operations" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...base, department: "" }).success).toBe(false);
    const noRole = offerSchema.parse({ ...base, department: "AI" });
    expect(noRole.designation).toBe("");
    expect(offerSchema.parse({ ...base, department: "AI", designation: "Prompt Engineer Trainee" }).designation).toBe("Prompt Engineer Trainee");
  });

  it("a letter with no designation still renders", async () => {
    const { renderOffer } = await import("@/modules/offers/server/pdf");
    const pdf = await renderOffer(offer({ designation: "", department: "HR" }));
    expect(pdf.length).toBeGreaterThan(1000);
  });
});

describe("offer letter pdf", () => {
  it("renders a draft and an issued, signed letter", async () => {
    const { renderOffer } = await import("@/modules/offers/server/pdf");
    const draft = await renderOffer(offer());
    expect(new TextDecoder().decode(draft.slice(0, 5))).toBe("%PDF-");
    const done = await renderOffer(offer({ status: "signed", issuedAt: "2026-12-30T05:00:00.000Z", issuedByName: "Karan", employeeSignature: sig, employeeSignedAt: "2026-12-31T05:00:00.000Z" }));
    expect(done.length).toBeGreaterThan(1000);
    const intern = await renderOffer(offer({ status: "issued", issuedAt: "2026-12-30T05:00:00.000Z", employmentType: "internship", internshipMonths: 3, probationMonths: 0, noticeDays: 0, monthlySalary: 5_000, designation: "Marketing Intern", workingHours: "Flexible timings" }));
    expect(intern.length).toBeGreaterThan(1000);
    if (process.env.OFFER_INTERN_OUT) (await import("node:fs")).writeFileSync(process.env.OFFER_INTERN_OUT, intern);
    if (process.env.OFFER_OUT) (await import("node:fs")).writeFileSync(process.env.OFFER_OUT, done);
    if (process.env.OFFER_DRAFT_OUT) (await import("node:fs")).writeFileSync(process.env.OFFER_DRAFT_OUT, draft);
  });
});
