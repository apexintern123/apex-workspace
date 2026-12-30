import { describe, expect, it } from "vitest";
import { slipEmail } from "@/modules/payroll/slip-email";

describe("salary slip email", () => {
  it("greets by first name, names the month and carries no amounts", () => {
    const m = slipEmail({ name: "Asha Rao", monthLabel: "December 2026", senderName: "Karan Rathod" });
    expect(m.subject).toBe("Your salary slip for December 2026 | Apex Smart Home Automation");
    expect(m.text).toContain("Dear Asha,");
    expect(m.html).toContain("Dear Asha,");
    expect(m.text).toContain("Karan Rathod");
    expect(m.text + m.html).not.toMatch(/₹|Rs\.?\s?\d/);
  });

  it("escapes anything odd in a name", () => {
    const m = slipEmail({ name: "<b>Hax</b> X", monthLabel: "December 2026", senderName: "A & B" });
    expect(m.html).not.toContain("<b>Hax");
    expect(m.html).toContain("A &amp; B");
  });
});
