import { describe, expect, it, vi } from "vitest";
import type { OfferLetter } from "@/modules/offers/types";

vi.mock("server-only", () => ({}));

const sig = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const offer = (over: Partial<OfferLetter> = {}): OfferLetter => ({
  id: "o1", refNo: "OFR-001", version: 1, status: "draft", supersedes: null, createdByName: "HR", issuedAt: null, issuedByName: null, adminSignature: null,
  employeeSignature: null, employeeSignedAt: null, updatedAt: null, candidateName: "Asha Rao", email: "asha@example.com", designation: "Installation Engineer",
  department: "Operations", workLocation: "Surat", reportingTo: ["Karan", "Pratiksha"], monthlySalary: 25_000, joiningDate: "2027-01-05",
  workingHours: "9:30 AM to 6:30 PM, Monday to Saturday", probationMonths: 3, noticeDays: 30, ...over,
});

describe("offer letter pdf", () => {
  it("renders a draft and an issued, signed letter", async () => {
    const { renderOffer } = await import("@/modules/offers/server/pdf");
    const draft = await renderOffer(offer());
    expect(new TextDecoder().decode(draft.slice(0, 5))).toBe("%PDF-");
    const done = await renderOffer(offer({ status: "signed", issuedAt: "2026-12-30T05:00:00.000Z", issuedByName: "Karan", adminSignature: sig, employeeSignature: sig, employeeSignedAt: "2026-12-31T05:00:00.000Z" }));
    expect(done.length).toBeGreaterThan(1000);
    if (process.env.OFFER_OUT) (await import("node:fs")).writeFileSync(process.env.OFFER_OUT, done);
    if (process.env.OFFER_DRAFT_OUT) (await import("node:fs")).writeFileSync(process.env.OFFER_DRAFT_OUT, draft);
  });
});
