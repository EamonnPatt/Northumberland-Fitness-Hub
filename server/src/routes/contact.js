import { Router } from "express";
import rateLimit from "express-rate-limit";
import { gymMailConfigured, sendToGym } from "../utils/gymMail.js";

// Handles both the "Contact" and "Join The Club" forms on the site (replaces
// the old cPanel contact.php), emailing them to the gym inbox.

const router = Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, message: "Too many messages. Please try again in a few minutes." },
});

// Strips CR/LF so form input can't be used to inject extra mail headers.
function clean(value) {
  return typeof value === "string" ? value.replace(/[\r\n]/g, "").trim() : "";
}

router.post("/", contactLimiter, async (req, res) => {
  const data = req.body;
  if (!data || typeof data !== "object") {
    return res.status(400).json({ ok: false, message: "Invalid request." });
  }

  function required(key) {
    const value = clean(data[key]);
    if (!value) {
      res.status(422).json({ ok: false, message: `Missing required field: ${key}` });
      return null;
    }
    return value;
  }

  let subject;
  let text;
  let email;
  let senderName;

  if (data.type === "register") {
    const firstName = required("firstName");
    if (firstName === null) return;
    const lastName = required("lastName");
    if (lastName === null) return;
    email = required("email");
    if (email === null) return;
    const phone = clean(data.phone);
    const membership = clean(data.membership);

    senderName = `${firstName} ${lastName}`;
    subject = "New membership signup — Northumberland Fitness";
    text = `First name: ${firstName}\nLast name: ${lastName}\nEmail: ${email}\nPhone: ${phone}\nMembership: ${membership}\n`;
  } else {
    const name = required("name");
    if (name === null) return;
    email = required("email");
    if (email === null) return;
    const message = typeof data.message === "string" ? data.message.trim() : "";
    if (!message) {
      return res.status(422).json({ ok: false, message: "Missing required field: message" });
    }

    senderName = name;
    subject = "New contact form message — Northumberland Fitness";
    text = `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}\n`;
  }

  if (!EMAIL_PATTERN.test(email)) {
    return res.status(422).json({ ok: false, message: "Please enter a valid email address." });
  }

  if (!gymMailConfigured()) {
    console.error("Contact form submitted but neither RESEND_API_KEY/MAIL_FROM nor SMTP_HOST is configured.");
    return res.status(500).json({ ok: false, message: "Could not send your message. Please try again later." });
  }

  try {
    await sendToGym({ senderName, replyTo: email, subject, text });
  } catch (err) {
    console.error("Failed to send contact email:", err);
    return res.status(500).json({ ok: false, message: "Could not send your message. Please try again later." });
  }

  res.json({ ok: true, message: "Thanks! We'll be in touch soon." });
});

export default router;
