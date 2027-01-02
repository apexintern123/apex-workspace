import "server-only";
import nodemailer from "nodemailer";
import { JWT } from "google-auth-library";

/** Every email goes out from this mailbox, with HR copied in. Override on Vercel with MAIL_FROM / MAIL_CC if it ever changes. */
const DEFAULT_FROM = "karanrathod19@apexsmarthome.in";
const DEFAULT_CC = "pratikshadubey16@apexsmarthome.in";

type Mail = { to: string; subject: string; text: string; html: string; attachments?: { filename: string; content: Buffer; contentType: string }[] };

const fromAddress = () => process.env.MAIL_FROM || DEFAULT_FROM;
const message = (m: Mail) => ({
  from: `"${process.env.MAIL_FROM_NAME || "Karan Rathod | Apex Smart Home Automation"}" <${fromAddress()}>`,
  cc: process.env.MAIL_CC || DEFAULT_CC,
  replyTo: process.env.MAIL_REPLY_TO || undefined,
  ...m,
});

/**
 * Two ways to send, same result for the reader:
 * 1. SMTP, when SMTP_USER and SMTP_PASSWORD (a Google App Password) are set.
 * 2. Otherwise the Gmail API, with the portal's Google service account acting as the sender mailbox
 *    (needs "domain-wide delegation" for the gmail.send scope, granted once in the Google Admin console).
 */
export async function sendMail(m: Mail) {
  if (process.env.SMTP_USER && process.env.SMTP_PASSWORD) return sendSmtp(m);
  return sendGmailApi(m);
}

async function sendSmtp(m: Mail) {
  const port = Number(process.env.SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  await transport.sendMail(message(m));
}

async function sendGmailApi(m: Mail) {
  // Build the finished message (headers, HTML, PDF attachment) without sending it, then hand it to Gmail.
  const built = await nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "unix" }).sendMail(message(m));
  const raw = (built.message as Buffer).toString("base64url");
  const jwt = new JWT({
    email: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
    key: (process.env.FIREBASE_ADMIN_PRIVATE_KEY ?? "").replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/gmail.send"],
    subject: fromAddress(),
  });
  let token: string | null | undefined;
  try {
    token = (await jwt.getAccessToken()).token;
  } catch (e) {
    const why = e instanceof Error ? e.message : "";
    if (/unauthorized_client|access_denied/.test(why)) throw new Error("Email is not set up yet. Google has not allowed the portal to send from the company mailbox (domain-wide delegation for gmail.send).");
    throw e;
  }
  if (!token) throw new Error("Email is not set up yet. Could not get a Google access token.");
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw }),
  });
  if (!res.ok) {
    const body = await res.text();
    if (res.status === 403 && /accessNotConfigured|has not been used|disabled/i.test(body)) throw new Error("Email is not set up yet. The Gmail API is not enabled for the portal's Google project.");
    throw new Error(`Gmail ${res.status}: ${body.slice(0, 200)}`);
  }
}
