import { describe, expect, it, vi } from "vitest";
import { DETAIL_FIELDS, DOCUMENTS, QUIZ } from "@/modules/onboarding/content";
import { detailsSchema } from "@/modules/onboarding/schema";

vi.mock("server-only", () => ({}));

describe("onboarding content", () => {
  it("has a correct answer for every quiz question, inside the options", async () => {
    const { QUIZ_ANSWERS } = await import("@/modules/onboarding/server/answers");
    expect(QUIZ_ANSWERS).toHaveLength(QUIZ.length);
    QUIZ_ANSWERS.forEach((a, i) => {
      expect(Number.isInteger(a)).toBe(true);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(QUIZ[i].options.length);
    });
  });
  it("uses unique keys", () => {
    expect(new Set(DETAIL_FIELDS.map((f) => f.key)).size).toBe(DETAIL_FIELDS.length);
    expect(new Set(DOCUMENTS.map((d) => d.key)).size).toBe(DOCUMENTS.length);
  });
});

describe("details checks", () => {
  const vals: Record<string, string> = { phone: "9876543210", motherPhone: "9876500000", fatherPhone: "9876500001", bankAccount: "123456789", ifsc: "HDFC0001234", experience: "fresher", dateOfBirth: "2000-01-01" };
  const ok = Object.fromEntries(DETAIL_FIELDS.map((f) => [f.key, vals[f.key] ?? "x"]));
  it("accepts good input and capitalises IFSC", () => {
    expect(detailsSchema.parse({ ...ok, ifsc: "hdfc0001234" }).ifsc).toBe("HDFC0001234");
  });
  it("asks for the Aadhaar address and both parents, not the Aadhaar or PAN number", () => {
    const keys = DETAIL_FIELDS.map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(["aadhaarAddress", "motherName", "motherPhone", "fatherName", "fatherPhone", "experience"]));
    expect(keys).not.toContain("aadhaarNumber");
    expect(keys).not.toContain("panNumber");
  });
  it("cleans spaces and +91, and the error names the field", () => {
    const r = detailsSchema.parse({ ...ok, phone: "+91 98765 43210", motherPhone: "098765-00000" });
    expect([r.phone, r.motherPhone]).toEqual(["9876543210", "9876500000"]);
    const bad = detailsSchema.safeParse({ ...ok, fatherPhone: "12345" });
    expect(bad.success).toBe(false);
    expect(JSON.stringify(bad.error)).toContain("Father's mobile number");
  });
  it("rejects a short phone, a bad experience value and an empty required field", () => {
    expect(detailsSchema.safeParse({ ...ok, phone: "12345" }).success).toBe(false);
    expect(detailsSchema.safeParse({ ...ok, experience: "maybe" }).success).toBe(false);
    expect(detailsSchema.safeParse({ ...ok, fullName: "  " }).success).toBe(false);
    expect(detailsSchema.safeParse({ ...ok, aadhaarAddress: "" }).success).toBe(false);
  });
});

describe("previous-job documents", () => {
  it("are only asked of people who have worked before", () => {
    const prev = DOCUMENTS.filter((d) => d.experienceOnly).map((d) => d.key);
    expect(prev).toEqual(["prev_offer", "prev_experience", "prev_salary"]);
  });
});
