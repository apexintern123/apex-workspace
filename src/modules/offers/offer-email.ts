import { formatDateKey } from "@/lib/time";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const SIGNATURE_TEXT = `Best Regards,

Karan Pravin Rathod
Founder & CEO
AAAPEXSMART HOME AUTOMATION PVT. LTD.

Comfort at Your Commands

Phone: +91 90330 14070
Email: karanrathod19@apexsmarthome.in
Web: www.apexsmarthome.in

Smart Home | KNX | Wired & Wireless Automation

24/7 Dedicated Support | Lifetime Technical Support`;

export const SIGNATURE_HTML = `<p style="margin-top:24px">Best Regards,</p>
<p style="margin:0"><strong>Karan Pravin Rathod</strong><br>Founder &amp; CEO<br>AAAPEXSMART HOME AUTOMATION PVT. LTD.</p>
<p style="margin:10px 0;color:#1d4ed8"><em>Comfort at Your Commands</em></p>
<p style="margin:0;font-size:14px">&#128222; +91 90330 14070<br>&#9993;&#65039; <a href="mailto:karanrathod19@apexsmarthome.in" style="color:#1d4ed8">karanrathod19@apexsmarthome.in</a><br>&#127760; <a href="https://www.apexsmarthome.in" style="color:#1d4ed8">www.apexsmarthome.in</a></p>
<p style="margin:10px 0 0;font-size:13px;color:#6b7280">Smart Home | KNX | Wired &amp; Wireless Automation<br>24/7 Dedicated Support | Lifetime Technical Support</p>`;

/** The email that carries an issued offer letter. No salary in the body: the figures are only in the attached PDF. */
export function offerEmail(o: { candidateName: string; email: string; employmentType: "fulltime" | "internship"; designation: string; department: string; joiningDate: string; refNo: string }, portalUrl: string) {
  const first = o.candidateName.trim().split(/\s+/)[0] || "there";
  const intern = o.employmentType === "internship";
  const what = intern ? "an internship" : "a position";
  const role = o.designation ? ` as ${o.designation}` : "";
  const joining = formatDateKey(o.joiningDate);
  const subject = `Your ${intern ? "internship" : "job"} offer from Apex Smart Home Automation (${o.refNo})`;
  const text = `Dear ${first},

Congratulations, and welcome to Apex Smart Home Automation!

We are delighted to offer you ${what}${role} in our ${o.department} department, starting on ${joining}. Your offer letter is attached to this email.

To accept it and complete your joining:
1. Open ${portalUrl}
2. Sign in with Google using this email address: ${o.email}
   (Please use exactly this Gmail. Your letter is linked to it.)
3. Read your offer letter and sign it on screen.
4. Fill in your details, upload your documents, read the Employee Rules & Regulations and answer the 3 short questions.

Once our team has checked everything, you will get access to the portal, where you clock in and out every day and see your salary slips.

If anything is unclear, just reply to this email and we will help.

We are excited to have you on the team.

${SIGNATURE_TEXT}
`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;max-width:560px">
<p>Dear ${esc(first)},</p>
<p><strong>Congratulations, and welcome to Apex Smart Home Automation!</strong></p>
<p>We are delighted to offer you ${what}${esc(role)} in our <strong>${esc(o.department)}</strong> department, starting on <strong>${esc(joining)}</strong>. Your offer letter is attached to this email.</p>
<p style="margin-bottom:4px"><strong>To accept it and complete your joining:</strong></p>
<ol style="margin-top:0;padding-left:20px">
<li>Open <a href="${esc(portalUrl)}" style="color:#1d4ed8">${esc(portalUrl)}</a></li>
<li>Sign in with Google using this email address: <strong>${esc(o.email)}</strong><br><span style="color:#6b7280;font-size:13px">Please use exactly this Gmail. Your letter is linked to it.</span></li>
<li>Read your offer letter and sign it on screen.</li>
<li>Fill in your details, upload your documents, read the Employee Rules &amp; Regulations and answer the 3 short questions.</li>
</ol>
<p>Once our team has checked everything, you will get access to the portal, where you clock in and out every day and see your salary slips.</p>
<p>If anything is unclear, just reply to this email and we will help.</p>
<p>We are excited to have you on the team.</p>
${SIGNATURE_HTML}
</div>`;
  return { subject, text, html };
}
