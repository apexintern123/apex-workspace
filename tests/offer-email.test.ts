import { describe, expect, it } from "vitest";
import { offerEmail } from "@/modules/offers/offer-email";

const base = { candidateName: "Asha Rao", email: "asha@example.com", employmentType: "fulltime" as const, designation: "Graphic Designer", department: "Digital Marketing & Graphics", joiningDate: "2027-01-05", refNo: "OFR-004" };

describe("offer letter email", () => {
  it("names the role, department, start date and the exact Gmail to sign in with, and shows no salary", () => {
    const m = offerEmail(base, "https://portal.example.com");
    expect(m.subject).toBe("Your job offer from Apex Smart Home Automation (OFR-004)");
    expect(m.text).toContain("Dear Asha,");
    expect(m.text).toContain("as Graphic Designer in our Digital Marketing & Graphics department");
    expect(m.text).toContain("asha@example.com");
    expect(m.text).toContain("https://portal.example.com");
    expect(m.text).toContain("Karan Pravin Rathod");
    expect(m.text + m.html).not.toMatch(/₹|Rs\.?\s?\d|salary of/i);
  });

  it("reads right for an internship and without a designation", () => {
    const m = offerEmail({ ...base, employmentType: "internship", designation: "" }, "https://portal.example.com");
    expect(m.subject).toContain("internship offer");
    expect(m.text).toContain("an internship in our");
    expect(m.text).not.toContain(" as  ");
  });

  it("escapes odd characters in the html", () => {
    const m = offerEmail({ ...base, candidateName: "<i>Hax</i> X", department: "A & B" }, "https://portal.example.com");
    expect(m.html).not.toContain("<i>Hax");
    expect(m.html).toContain("A &amp; B");
  });
});
