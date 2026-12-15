import nodemailer from "nodemailer";

// Emails the gym's own inbox (the contact form, class sign-ups). Sends through
// Resend's web API when RESEND_API_KEY and MAIL_FROM are set (GoDaddy Node
// hosting blocks SMTP); otherwise falls back to SMTP, e.g.
// SMTP_HOST=mail.northumberlandfitness.com, port 465.

export const GYM_INBOX = process.env.CONTACT_TO || "contact@northumberlandfitness.com";

let transporter;
function getTransporter() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  }
  return transporter;
}

export function gymMailConfigured() {
  return Boolean((process.env.RESEND_API_KEY && process.env.MAIL_FROM) || process.env.SMTP_HOST);
}

// Shows `senderName` as the sender, with `replyTo` as the Reply-To, so staff
// can answer the person directly. Throws if the email couldn't be sent.
export async function sendToGym({ senderName, replyTo, subject, text }) {
  const { RESEND_API_KEY, MAIL_FROM } = process.env;
  if (RESEND_API_KEY && MAIL_FROM) {
    // The address itself must stay on the domain verified in Resend, so the
    // visitor's own address can't be used as the From.
    const sendingAddress = MAIL_FROM.match(/<([^>]+)>/)?.[1] || MAIL_FROM;
    const displayName = (senderName || "").replace(/["<>\r\n]/g, "").slice(0, 80);
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: displayName ? `${displayName} <${sendingAddress}>` : MAIL_FROM,
        to: [GYM_INBOX],
        reply_to: replyTo,
        subject,
        text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new Error(`Resend responded ${response.status}: ${await response.text().catch(() => "")}`);
    }
    return;
  }
  if (!process.env.SMTP_HOST) {
    throw new Error("Neither RESEND_API_KEY/MAIL_FROM nor SMTP_HOST is configured.");
  }
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: GYM_INBOX,
    replyTo,
    subject,
    text,
  });
}
