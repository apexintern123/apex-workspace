import { describe, expect, it } from "vitest";
import {
  dateToIstLocal,
  daysInRange,
  formatDuration,
  istDateKey,
  istLocalToDate,
  istMinutesOfDay,
  secondsBetween,
  shiftDateKey,
  weekStartKey,
} from "@/lib/time";

describe("IST day keys", () => {
  it("uses the IST date, not UTC", () => {
    // 20:00 UTC on the 14th is 01:30 IST on the 15th
    expect(istDateKey(new Date("2026-12-14T20:00:00Z"))).toBe("2026-12-15");
    expect(istDateKey(new Date("2026-12-14T18:29:59Z"))).toBe("2026-12-14");
    expect(istDateKey(new Date("2026-12-14T18:30:00Z"))).toBe("2026-12-15");
  });

  it("gives minutes since IST midnight", () => {
    expect(istMinutesOfDay(new Date("2026-12-15T10:05:00+05:30"))).toBe(605);
    expect(istMinutesOfDay(new Date("2026-12-15T00:00:00+05:30"))).toBe(0);
  });

  it("shifts day keys across month and year ends", () => {
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2027-03-01", -1)).toBe("2027-02-28");
    expect(shiftDateKey("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("finds the Monday that starts a week", () => {
    expect(weekStartKey("2026-12-17")).toBe("2026-12-14"); // Thursday -> Monday
    expect(weekStartKey("2026-12-14")).toBe("2026-12-14");
  });

  it("counts days in a range inclusively", () => {
    expect(daysInRange("2026-12-01", "2026-12-01")).toBe(1);
    expect(daysInRange("2026-12-01", "2026-12-31")).toBe(31);
  });
});

describe("durations", () => {
  it("measures whole seconds between two times", () => {
    const a = new Date("2026-12-15T10:00:00+05:30");
    const b = new Date("2026-12-15T18:30:00+05:30");
    expect(secondsBetween(a, b)).toBe(8.5 * 3600);
  });

  it("formats hours and minutes", () => {
    expect(formatDuration(8.5 * 3600)).toBe("8h 30m");
    expect(formatDuration(0)).toMatch(/0/);
  });
});

describe("IST local input", () => {
  it("round-trips datetime-local values", () => {
    const d = istLocalToDate("2026-12-15T09:30");
    expect(d?.toISOString()).toBe("2026-12-15T04:00:00.000Z");
    expect(dateToIstLocal(d!)).toBe("2026-12-15T09:30");
  });

  it("rejects garbage", () => {
    expect(istLocalToDate("not a date")).toBeNull();
    expect(istLocalToDate("")).toBeNull();
  });
});
