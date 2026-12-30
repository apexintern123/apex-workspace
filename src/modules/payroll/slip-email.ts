const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The email that goes with a salary slip. No amounts in the body: the figures are only in the attached PDF. */
const SIGNATURE_TEXT = `Best Regards,

Karan Pravin Rathod
Founder & CEO
AAAPEXSMART HOME AUTOMATION PVT. LTD.

Comfort at Your Commands

Phone: +91 90330 14070
Email: karanrathod19@apexsmarthome.in
Web: www.apexsmarthome.in

Smart Home | KNX | Wired & Wireless Automation

24/7 Dedicated Support | Lifetime Technical Support`;

const SIGNATURE_HTML = `<p style="margin-top:24px">Best Regards,</p>
<p style="margin:0"><strong>Karan Pravin Rathod</strong><br>Founder &amp; CEO<br>AAAPEXSMART HOME AUTOMATION PVT. LTD.</p>
<p style="margin:10px 0;color:#1d4ed8"><em>Comfort at Your Commands</em></p>
<p style="margin:0;font-size:14px">&#128222; +91 90330 14070<br>&#9993;&#65039; <a href="mailto:karanrathod19@apexsmarthome.in" style="color:#1d4ed8">karanrathod19@apexsmarthome.in</a><br>&#127760; <a href="https://www.apexsmarthome.in" style="color:#1d4ed8">www.apexsmarthome.in</a></p>
<p style="margin:10px 0 0;font-size:13px;color:#6b7280">Smart Home | KNX | Wired &amp; Wireless Automation<br>24/7 Dedicated Support | Lifetime Technical Support</p>`;

export function slipEmail(opts: { name: string; monthLabel: string }) {
  const first = opts.name.trim().split(/\s+/)[0] || "there";
  const subject = `Your salary slip for ${opts.monthLabel} | Apex Smart Home Automation`;
  const text = `Dear ${first},

Please find attached your salary slip for ${opts.monthLabel}.

It shows your paid days, earnings and deductions for the month. Please read it once, and let HR know within 7 days if anything looks wrong so it can be checked and corrected.

You can also download this slip, and the ones from earlier months, any time from your Profile in the Apex Workspace portal.

This slip is confidential and meant only for you. Please do not share it.

Thank you for your work this month.

${SIGNATURE_TEXT}
`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;max-width:560px">
<p>Dear ${esc(first)},</p>
<p>Please find attached your <strong>salary slip for ${esc(opts.monthLabel)}</strong>.</p>
<p>It shows your paid days, earnings and deductions for the month. Please read it once, and let HR know <strong>within 7 days</strong> if anything looks wrong so it can be checked and corrected.</p>
<p>You can also download this slip, and the ones from earlier months, any time from your <strong>Profile</strong> in the Apex Workspace portal.</p>
<p style="color:#6b7280;font-size:13px">This slip is confidential and meant only for you. Please do not share it.</p>
<p>Thank you for your work this month.</p>
${SIGNATURE_HTML}
</div>`;
  return { subject, text, html };
}
