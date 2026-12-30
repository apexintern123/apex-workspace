import { describe, expect, it } from "vitest";
import { clockInSchema, taskIsEnough } from "@/lib/validation/attendance";

describe("to-do list wording", () => {
  it("rejects one-word and very short tasks", () => {
    expect(taskIsEnough("work")).toBe(false);
    expect(taskIsEnough("call clients")).toBe(false);
    expect(taskIsEnough("call all the clients")).toBe(true);
  });
  it("rejects padding with the same word", () => {
    expect(taskIsEnough("work work work work")).toBe(false);
    expect(taskIsEnough("Call 5 leads and update the sheet")).toBe(true);
  });
  it("needs at least one task and every task must pass", () => {
    expect(clockInSchema.safeParse({ tasks: [] }).success).toBe(false);
    expect(clockInSchema.safeParse({ tasks: ["Call 5 leads and update the sheet", "meeting"] }).success).toBe(false);
    expect(clockInSchema.safeParse({ tasks: ["Call 5 leads and update the sheet"] }).success).toBe(true);
  });
});
