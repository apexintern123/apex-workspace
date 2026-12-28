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
  const ok = Object.fromEntries(DETAIL_FIELDS.map((f) => [f.key, f.key === "dateOfBirth" ? "2000-01-01" : f.pattern ? ({ phone: "9876543210", emergencyPhone: "9876500000", aadhaarNumber: "123412341234", panNumber: "ABCDE1234F", bankAccount: "123456789", ifsc: "HDFC0001234" } as Record<string, string>)[f.key] : "x"]));
  it("accepts good input and capitalises PAN and IFSC", () => {
    const r = detailsSchema.parse({ ...ok, panNumber: "abcde1234f", ifsc: "hdfc0001234" });
    expect(r.panNumber).toBe("ABCDE1234F");
    expect(r.ifsc).toBe("HDFC0001234");
  });
  it("cleans spaces and +91, and the error names the field", () => {
    const r = detailsSchema.parse({ ...ok, phone: "+91 98765 43210", emergencyPhone: "098765-00000", aadhaarNumber: "1234 1234 1234" });
    expect([r.phone, r.emergencyPhone, r.aadhaarNumber]).toEqual(["9876543210", "9876500000", "123412341234"]);
    const bad = detailsSchema.safeParse({ ...ok, emergencyPhone: "12345" });
    expect(bad.success).toBe(false);
    expect(JSON.stringify(bad.error)).toContain("Emergency contact number");
  });
  it("rejects a short phone, a bad Aadhaar and an empty required field", () => {
    expect(detailsSchema.safeParse({ ...ok, phone: "12345" }).success).toBe(false);
    expect(detailsSchema.safeParse({ ...ok, aadhaarNumber: "1234" }).success).toBe(false);
    expect(detailsSchema.safeParse({ ...ok, fullName: "  " }).success).toBe(false);
  });
});
