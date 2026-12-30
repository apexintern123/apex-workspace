import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatDateKey } from "@/lib/time";
import { rupeesInWords } from "@/lib/money";
import { drawSignoff } from "@/lib/pdf-signoff";
import type { OfferLetter } from "../types";

// SAMPLE WORDING: replace the paragraphs below once the company's real offer letter is shared.
// The header and footer bands are cut out of the salary slip template so both documents look alike.
const K = 595.2756 / 924;
const HEADER_PX = 188;
const FOOTER_PX = 1234;
const NAVY = rgb(0.09, 0.1, 0.32);
const TEXT = rgb(0.15, 0.17, 0.25);
const GREY = rgb(0.45, 0.47, 0.55);
const safe = (s: string) => s.replace(/[^\x20-\x7E]/g, "?");
const money = (n: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** Last day of an internship that starts on `start` and runs `months` months. */
function endDate(start: string, months: number): string {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function terms(o: OfferLetter): string[] {
  if (o.employmentType === "internship") {
    return [
      o.monthlySalary > 0
        ? `You will be paid a stipend each month, according to the company's attendance and payroll rules in force from time to time.`
        : `This is an unpaid internship. No stipend is payable.`,
      `The internship lasts ${plural(o.internshipMonths, "month")} from the start date and ends on its own at the end of that period. It does not promise a job afterwards. Either side may end it earlier by telling the other in writing.`,
      `You agree to follow the company's policies and to keep company and customer information confidential, during and after the internship.`,
      `On satisfactory completion of the internship you will receive a certificate.`,
      `This offer depends on satisfactory verification of the documents and details you provide. It lapses if you do not start on the date above unless the company agrees otherwise.`,
    ];
  }
  return [
    `Your salary will be paid monthly, according to the company's attendance and payroll rules in force from time to time, and after any deductions required by law.`,
    o.probationMonths > 0
      ? `You will be on probation for ${plural(o.probationMonths, "month")} from the date of joining. Confirmation after probation is at the company's discretion.`
      : `Your employment is confirmed from the date of joining.`,
    `Either side may end the employment by giving ${plural(o.noticeDays, "day")} written notice, or salary in lieu of the notice period.`,
    `You agree to follow the company's policies, to keep company and customer information confidential, and to work only for the company during your employment.`,
    `This offer depends on satisfactory verification of the documents and details you provide. It lapses if you do not join on the date above unless the company agrees otherwise.`,
  ];
}

export async function renderOffer(o: OfferLetter): Promise<Uint8Array> {
  const template = await PDFDocument.load(await readFile(path.join(process.cwd(), "src/assets/salary-slip-template.pdf")));
  const src = template.getPage(0);
  const W = src.getWidth();
  const H = src.getHeight();

  const doc = await PDFDocument.create();
  const [headerBand] = await doc.embedPages([src], [{ left: 0, bottom: H - HEADER_PX * K, right: W, top: H }]);
  const [footerBand] = await doc.embedPages([src], [{ left: 0, bottom: 0, right: W, top: H - FOOTER_PX * K }]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const marginX = 52;
  const top = H - HEADER_PX * K - 26;
  const bottom = (H - FOOTER_PX * K) + 14;
  const width = W - marginX * 2;
  let page!: PDFPage;
  let y = 0;

  const draft = o.status === "draft";
  const newPage = () => {
    page = doc.addPage([W, H]);
    page.drawPage(headerBand, { x: 0, y: H - HEADER_PX * K });
    page.drawPage(footerBand, { x: 0, y: 0 });
    if (draft) page.drawText("DRAFT - NOT ISSUED", { x: 110, y: 250, size: 58, font: bold, color: rgb(0.85, 0.1, 0.1), opacity: 0.18, rotate: degrees(35) });
    y = top;
  };
  const need = (h: number) => { if (y - h < bottom) newPage(); };

  const wrap = (text: string, f: PDFFont, size: number, maxW: number) => {
    const lines: string[] = [];
    let line = "";
    for (const w of safe(text).split(/\s+/)) {
      const t = line ? `${line} ${w}` : w;
      if (f.widthOfTextAtSize(t, size) > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  };
  const para = (text: string, opts: { f?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; gap?: number; indent?: number } = {}) => {
    const f = opts.f ?? font, size = opts.size ?? 9.5, indent = opts.indent ?? 0;
    const lines = wrap(text, f, size, width - indent);
    need(lines.length * (size + 3) + (opts.gap ?? 6));
    for (const l of lines) { page.drawText(l, { x: marginX + indent, y, size, font: f, color: opts.color ?? TEXT }); y -= size + 3; }
    y -= opts.gap ?? 6;
  };

  newPage();
  const intern = o.employmentType === "internship";
  const title = intern ? "OFFER OF INTERNSHIP" : "OFFER OF EMPLOYMENT";
  page.drawText(title, { x: (W - bold.widthOfTextAtSize(title, 16)) / 2, y, size: 16, font: bold, color: NAVY });
  y -= 22;
  page.drawText(safe(`Ref: ${o.refNo}${o.version > 1 ? ` (version ${o.version})` : ""}`), { x: marginX, y, size: 9, font, color: GREY });
  const dateText = o.issuedAt ? formatDateKey(o.issuedAt.slice(0, 10)) : "Date of issue: on signing";
  page.drawText(safe(dateText), { x: W - marginX - font.widthOfTextAtSize(safe(dateText), 9), y, size: 9, font, color: GREY });
  y -= 18;

  para("To,", { gap: 2 });
  para(o.candidateName, { f: bold, gap: o.email ? 1 : 8 });
  if (o.email) para(o.email, { size: 9, color: GREY, gap: 8 });
  const role = o.designation ? ` as ${o.designation}` : "";
  para(`Subject: Offer of ${intern ? "internship" : "employment"}${role} in the ${o.department} department`, { f: bold, color: NAVY, gap: 8 });
  para(`Dear ${o.candidateName.split(" ")[0]},`);
  para(`We are pleased to offer you ${intern ? "an internship" : o.designation ? "the position" : "a position"}${role} in the ${o.department} department at Apex Smart Home Automation Private Limited ("the company"). The main terms of your ${intern ? "internship" : "employment"} are set out below.`, { gap: 8 });

  // Key terms table
  const rows: [string, string][] = [
    ...(o.designation ? ([[intern ? "Role" : "Designation", o.designation]] as [string, string][]) : []),
    ["Department", o.department],
    [intern ? "Start date" : "Date of joining", formatDateKey(o.joiningDate)],
    ...(intern ? ([["Duration", `${plural(o.internshipMonths, "month")} (until ${formatDateKey(endDate(o.joiningDate, o.internshipMonths))})`]] as [string, string][]) : []),
    ["Work location", o.workLocation],
    ...(o.reportingTo ? ([["Reporting to", o.reportingTo]] as [string, string][]) : []),
    intern
      ? ["Monthly stipend", o.monthlySalary > 0 ? `Rs. ${money(o.monthlySalary)} (${rupeesInWords(o.monthlySalary)})` : "Unpaid internship"]
      : ["Monthly salary", `Rs. ${money(o.monthlySalary)} (${rupeesInWords(o.monthlySalary)})`],
    ["Working hours", o.workingHours],
    ...(intern
      ? []
      : ([
          ["Probation", o.probationMonths > 0 ? plural(o.probationMonths, "month") : "None"],
          ["Notice period", plural(o.noticeDays, "day")],
        ] as [string, string][])),
  ];
  const labelW = 120;
  for (const [k, v] of rows) {
    const lines = wrap(v, bold, 9.5, width - labelW - 12);
    const h = lines.length * 12.5 + 6;
    need(h);
    page.drawRectangle({ x: marginX, y: y - h + 10, width, height: h, color: rgb(0.96, 0.96, 0.99) });
    page.drawText(safe(k), { x: marginX + 8, y: y - 1, size: 9, font, color: GREY });
    let ly = y - 1;
    for (const l of lines) { page.drawText(l, { x: marginX + labelW, y: ly, size: 9.5, font: bold, color: NAVY }); ly -= 12.5; }
    y -= h + 2;
  }
  y -= 6;

  para("Terms", { f: bold, color: NAVY, gap: 5 });
  terms(o).forEach((t, i) => para(`${i + 1}.  ${t}`, { gap: 4, size: 9 }));
  para("Please sign below to accept this offer. We look forward to working with you.", { gap: 6 });

  // Signatures
  need(130); // room for the signature block and the seal under it
  const colW = width / 2;
  const sigY = y;
  page.drawText("Accepted by", { x: marginX + colW + 10, y: sigY, size: 9, font: bold, color: NAVY });
  const place = async (dataUrl: string | null, x: number) => {
    if (!dataUrl) return;
    const img = await doc.embedPng(Buffer.from(dataUrl.split(",")[1], "base64"));
    const h = 44, w = Math.min(150, (img.width / img.height) * h);
    page.drawImage(img, { x, y: sigY - 8 - h, width: w, height: h });
  };
  await place(o.employeeSignature, marginX + colW + 10);
  const lineY = sigY - 58;
  // The director's signature, stamp and company seal go on every letter once it is issued.
  // The round seal goes below the signature block, under the "Authorised Signatory" caption.
  const sealSize = 52;
  if (!draft) await drawSignoff(doc, page, { x: marginX, baseY: lineY + 3, stampWidth: 150, seal: { x: marginX + 4, y: lineY - 18 - sealSize, size: sealSize } });
  page.drawLine({ start: { x: marginX, y: lineY }, end: { x: marginX + colW - 30, y: lineY }, thickness: 0.6, color: GREY });
  page.drawLine({ start: { x: marginX + colW + 10, y: lineY }, end: { x: marginX + width, y: lineY }, thickness: 0.6, color: GREY });
  page.drawText("Authorised Signatory", { x: marginX, y: lineY - 12, size: 9, font, color: TEXT });
  page.drawText(safe(o.candidateName), { x: marginX + colW + 10, y: lineY - 12, size: 9, font, color: TEXT });
  if (o.employeeSignedAt) page.drawText(safe(`Signed on ${formatDateKey(o.employeeSignedAt.slice(0, 10))}`), { x: marginX + colW + 10, y: lineY - 24, size: 8, font, color: GREY });

  return doc.save();
}
