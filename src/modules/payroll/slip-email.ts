const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The email that goes with a salary slip. No amounts in the body: the figures are only in the attached PDF. */
export function slipEmail(opts: { name: string; monthLabel: string; senderName: string }) {
  const first = opts.name.trim().split(/\s+/)[0] || "there";
  const subject = `Your salary slip for ${opts.monthLabel} | Apex Smart Home Automation`;
  const text = `Dear ${first},

Please find attached your salary slip for ${opts.monthLabel}.

It shows your paid days, earnings and deductions for the month. Please read it once, and let HR know within 7 days if anything looks wrong so it can be checked and corrected.

You can also download this slip, and the ones from earlier months, any time from your Profile in the Apex Workspace portal.

This slip is confidential and meant only for you. Please do not share it.

Thank you for your work this month.

Warm regards,
${opts.senderName}
Apex Smart Home Automation Private Limited
`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;max-width:560px">
<p>Dear ${esc(first)},</p>
<p>Please find attached your <strong>salary slip for ${esc(opts.monthLabel)}</strong>.</p>
<p>It shows your paid days, earnings and deductions for the month. Please read it once, and let HR know <strong>within 7 days</strong> if anything looks wrong so it can be checked and corrected.</p>
<p>You can also download this slip, and the ones from earlier months, any time from your <strong>Profile</strong> in the Apex Workspace portal.</p>
<p style="color:#6b7280;font-size:13px">This slip is confidential and meant only for you. Please do not share it.</p>
<p>Thank you for your work this month.</p>
<p style="margin-top:24px">Warm regards,<br><strong>${esc(opts.senderName)}</strong><br>Apex Smart Home Automation Private Limited</p>
</div>`;
  return { subject, text, html };
}
