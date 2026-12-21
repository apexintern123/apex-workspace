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
  it("uses EMP for employees and HR, ADMIN for administrators", () => {
    expect(formatEmployeeId(2, "worker")).toBe("EMP-002");
    expect(formatEmployeeId(2, "hr")).toBe("EMP-002");
    expect(formatEmployeeId(2, "admin")).toBe("ADMIN-002");
  });
});
