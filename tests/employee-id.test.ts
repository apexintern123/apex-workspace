import { describe, expect, it } from "vitest";
import { formatEmployeeId } from "@/lib/employee-id";

describe("formatEmployeeId", () => {
  it("pads to three digits", () => {
    expect(formatEmployeeId(1)).toBe("EMP-001");
    expect(formatEmployeeId(42)).toBe("EMP-042");
    expect(formatEmployeeId(999)).toBe("EMP-999");
  });
  it("keeps counting past 999", () => {
    expect(formatEmployeeId(1000)).toBe("EMP-1000");
  });
});
