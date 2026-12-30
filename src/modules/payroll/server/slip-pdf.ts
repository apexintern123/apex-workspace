import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, degrees, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { formatDateKey } from "@/lib/time";
import { rupeesInWords } from "@/lib/money";
import { drawSignoff } from "@/lib/pdf-signoff";
import { PAY_MODE_LABEL } from "../runs";
import type { SlipData } from "../slip";

// The company's own slip PDF is the base; we only write the numbers onto it.
// Positions were measured on the template at 924 x 1308 px (A4), measured from the top-left.
const K = 595.2756 / 924;
const NAVY = rgb(0.09, 0.1, 0.32);
const GREY = rgb(0.45, 0.47, 0.55);

/** Standard PDF fonts only handle basic Latin, so anything else is replaced rather than crashing. */
const safe = (s: string) => s.replace(/[^\x20-\x7E]/g, "?");
const money = (n: number) => new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

export async function renderSlip(d: SlipData, draft = false): Promise<Uint8Array> {
  const template = await readFile(path.join(process.cwd(), "src/assets/salary-slip-template.pdf"));
  const doc = await PDFDocument.load(template);
  const page = doc.getPage(0);
  const H = page.getHeight();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const X = (px: number) => px * K;
  const Y = (px: number) => H - px * K;
  const text = (s: string, px: number, py: number, f: PDFFont = font, size = 9.5, color = NAVY) =>
    page.drawText(safe(s), { x: X(px), y: Y(py), size, font: f, color });
  const right = (s: string, px: number, py: number, f: PDFFont = font, size = 9.5, color = NAVY) => {
    const t = safe(s);
    page.drawText(t, { x: X(px) - f.widthOfTextAtSize(t, size), y: Y(py), size, font: f, color });
  };
  const fit = (s: string, maxPx: number, size: number, f: PDFFont) => {
    let t = safe(s);
    while (t.length > 3 && f.widthOfTextAtSize(t, size) > maxPx * K) t = t.slice(0, -1);
    return t;
  };

  // Employee details: the value sits under each label.
  const L = 75;
  const R = 475;
  const rows = [360, 419, 478, 537].map((y) => y + 21);
  text(fit(d.name, 350, 10, bold), L, rows[0], bold, 10);
  text(d.employeeId, L, rows[1], bold, 10);
  if (d.designation) text(fit(d.designation, 350, 10, bold), R, rows[0], bold, 10);
  if (d.department) text(fit(d.department, 350, 10, bold), R, rows[1], bold, 10);
  text(d.monthLabel, L, rows[2], bold, 10);
  text(`${d.paidDays}`, L, rows[3], bold, 10);
  text(formatDateKey(d.joiningDate), R, rows[2], bold, 10);
  text(`${d.workingDays}`, R, rows[3], bold, 10);

  // Earnings
  right(money(d.basic), 432, 675);
  right("-", 432, 717, font, 9.5, GREY);
  right("-", 432, 759, font, 9.5, GREY);
  right(d.otherEarnings > 0 ? money(d.otherEarnings) : "-", 432, 801, font, 9.5, d.otherEarnings > 0 ? NAVY : GREY);
  if (d.otherEarningsNote) text(`includes ${d.otherEarningsNote}`, 87, 811, font, 6, GREY);

  // Deductions: PF, professional tax and TDS are not tracked by the portal.
  right("-", 840, 675, font, 9.5, GREY);
  right("-", 840, 717, font, 9.5, GREY);
  right("-", 840, 759, font, 9.5, GREY);
  right(d.deductions > 0 ? money(d.deductions) : "-", 840, 801, font, 9.5, d.deductions > 0 ? NAVY : GREY);
  if (d.deductionsNote) text(`includes ${d.deductionsNote}`, 491, 811, font, 6, GREY);

  right(money(d.gross), 412, 877, bold, 10);
  right(money(d.deductions), 822, 877, bold, 10);
  right(money(d.net), 796, 984, bold, 17, rgb(1, 1, 1));

  text(fit(rupeesInWords(d.net), 770, 9.5, bold), L, 1058, bold, 9.5);
  if (d.paid) {
    text(PAY_MODE_LABEL[d.paid.mode], L, 1118, bold, 10);
    text(formatDateKey(d.paid.date), R, 1118, bold, 10);
  } else {
    text("Not paid yet", L, 1118, font, 10, GREY);
  }
  // Director's signature, stamp and company seal, just above the "Authorised signatory" line (also on the watermarked draft, so the layout can be checked).
  // The round seal sits in the middle of the page, between the employee and authorised signature lines.
  const sealSize = 54;
  await drawSignoff(doc, page, { x: X(605), baseY: Y(1190) - 6, stampWidth: 112, seal: { x: page.getWidth() / 2 - sealSize / 2, y: Y(1190) - 12, size: sealSize } });
  if (draft) {
    const t = "DRAFT - NOT FINAL";
    const size = 64;
    page.drawText(t, { x: X(150), y: Y(720), size, font: bold, color: rgb(0.85, 0.1, 0.1), opacity: 0.25, rotate: degrees(35) });
  }
  return doc.save();
}

