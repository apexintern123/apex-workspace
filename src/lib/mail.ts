import "server-only";
import nodemailer from "nodemailer";

/** Every email goes out from this mailbox, with HR copied in. Override on Vercel with MAIL_FROM / MAIL_CC if it ever changes. */
const DEFAULT_FROM = "karanrathod19@apexsmarthome.in";
const DEFAULT_CC = "pratikshadubey16@apexsmarthome.in";

export function mailConfigured(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

/** Sends through the company mailbox (Gmail / Google Workspace with an App Password). Throws a clear message if it is not set up. */
export async function sendMail(opts: { to: string; subject: string; text: string; html: string; attachments?: { filename: string; content: Buffer; contentType: string }[] }) {
  if (!mailConfigured()) throw new Error("Email is not set up yet. Add SMTP_USER and SMTP_PASSWORD (see the README).");
  const user = process.env.SMTP_USER as string;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT) || 465,
    secure: (Number(process.env.SMTP_PORT) || 465) === 465,
    auth: { user, pass: process.env.SMTP_PASSWORD },
  });
  await transport.sendMail({
    from: `"${process.env.MAIL_FROM_NAME || "Karan Rathod | Apex Smart Home Automation"}" <${process.env.MAIL_FROM || DEFAULT_FROM}>`,
    cc: process.env.MAIL_CC || DEFAULT_CC,
    replyTo: process.env.MAIL_REPLY_TO || undefined,
    ...opts,
  });
}
