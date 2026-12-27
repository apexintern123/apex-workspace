import { describe, expect, it } from "vitest";
import { addMonthsToDateKey, advanceEligibleFrom, deductionMonth, maxAdvance } from "@/modules/advances/rules";
import { hrReviewSchema } from "@/lib/validation/review";
import { createAdvanceSchema } from "@/lib/validation/advances";

describe("advance rules", () => {
  it("opens exactly 3 months after joining", () => {
    expect(advanceEligibleFrom("2026-12-22")).toBe("2027-03-22");
    expect(advanceEligibleFrom("2026-11-30")).toBe("2027-02-28");
    expect(advanceEligibleFrom("2026-10-31")).toBe("2027-01-31");
  });
  it("handles month and year rollover", () => {
    expect(addMonthsToDateKey("2026-11-15", 3)).toBe("2027-02-15");
    expect(addMonthsToDateKey("2024-11-30", 3)).toBe("2025-02-28");
    expect(addMonthsToDateKey("2023-11-30", 3)).toBe("2024-02-29");
  });
  it("is cut from the month after approval", () => {
    expect(deductionMonth("2026-12-27")).toBe("2027-01");
    expect(deductionMonth("2027-03-01")).toBe("2027-04");
    expect(deductionMonth("2026-06-30")).toBe("2026-07");
  });
  it("caps the amount at one month's salary", () => {
    expect(maxAdvance(20_000)).toBe(20_000);
    expect(maxAdvance(15_500.9)).toBe(15_500);
  });
  it("validates the request form", () => {
    expect(createAdvanceSchema.safeParse({ amount: 5000, reason: "Medical" }).success).toBe(true);
    expect(createAdvanceSchema.safeParse({ amount: 0, reason: "Medical" }).success).toBe(false);
    expect(createAdvanceSchema.safeParse({ amount: 5000, reason: "x" }).success).toBe(false);
  });
});

describe("HR review", () => {
  it("a recommendation needs no note", () => {
    expect(hrReviewSchema.safeParse({ recommend: true }).success).toBe(true);
  });
  it("not recommending needs a reason", () => {
    expect(hrReviewSchema.safeParse({ recommend: false, note: "" }).success).toBe(false);
    expect(hrReviewSchema.safeParse({ recommend: false, note: "Already took leave this month" }).success).toBe(true);
  });
});
