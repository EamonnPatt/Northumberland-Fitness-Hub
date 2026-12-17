import { Router } from "express";
import rateLimit from "express-rate-limit";
import { CLASS_SESSIONS, findSession, isListed, isOpen } from "../classSchedule.js";
import { countSignups, createSignup, deleteSignup, listSignups } from "../models/ClassSignup.js";
import { getOrCreateSiteContent } from "../models/SiteContent.js";
import { gymMailConfigured, sendToGym } from "../utils/gymMail.js";

function formatStart(startsAt) {
  return new Date(startsAt).toLocaleString("en-US", {
    timeZone: "America/Toronto",
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Emails each new sign-up to the gym inbox (the same one as the contact form).
// Runs after the sign-up is saved and never fails it: the admin panel's Class
// Sign-ups tab still has everyone if an email doesn't go through.
function emailSignup(session, signup, total) {
  const when = formatStart(session.startsAt);
  const over = total > session.capacity ? ` (over the ${session.capacity}-person target)` : "";
  sendToGym({
    senderName: signup.name,
    replyTo: signup.email,
    subject: `Class sign-up: ${signup.name} — ${session.name}, ${when}`,
    text:
      `New sign-up from the website.\n\n` +
      `Class: ${session.name}\nWhen: ${when}\n\n` +
      `Name: ${signup.name}\nPhone: ${signup.phone}\nEmail: ${signup.email}\n\n` +
      `Signed up so far: ${total} of ${session.capacity}${over}\n` +
      `See everyone in the admin panel under Class Sign-ups.\n`,
  }).catch((err) => console.error("Failed to email class sign-up:", err));
}

function publicSession(session, signedUp) {
  return {
    id: session.id,
    name: session.name,
    description: session.description || "",
    startsAt: session.startsAt,
    durationMinutes: session.durationMinutes,
    capacity: session.capacity,
    free: Boolean(session.free),
    signedUp,
    open: isOpen(session),
  };
}

// Public: /api/classes
const router = Router();

const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, message: "Too many sign-ups from this device. Please try again in a few minutes." },
});

router.get("/", async (_req, res, next) => {
  try {
    const counts = await countSignups();
    const sessions = CLASS_SESSIONS.filter((session) => isListed(session))
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
      .map((session) => publicSession(session, counts[session.id] || 0));
    res.json({ ok: true, sessions });
  } catch (err) {
    next(err);
  }
});

const requestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, message: "Too many requests from this device. Please try again in a few minutes." },
});

// Single-line text with CR/LF removed, so it can't add mail headers.
const oneLine = (value) => (typeof value === "string" ? value.replace(/[\r\n]+/g, " ").trim() : "");

// "Request this class" on a class type: emails the gym inbox so staff can
// schedule it. Nothing is saved; the visitor's address is the Reply-To.
router.post("/requests", requestLimiter, async (req, res, next) => {
  try {
    const body = req.body || {};
    const classType = oneLine(body.classType);
    const name = oneLine(body.name).replace(/\s+/g, " ");
    const email = oneLine(body.email).toLowerCase();
    const phone = oneLine(body.phone);
    const message = typeof body.message === "string" ? body.message.trim() : "";

    const { classTypes } = await getOrCreateSiteContent();
    const type = classTypes.find((item) => item.name.toLowerCase() === classType.toLowerCase());
    if (!type) return res.status(404).json({ ok: false, message: "That class isn't offered right now." });
    if (!name) return res.status(422).json({ ok: false, message: "Please enter your name." });
    if (name.length > 120) return res.status(422).json({ ok: false, message: "Name is too long." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
      return res.status(422).json({ ok: false, message: "Please enter a valid email address." });
    }
    if (phone.length > 40) return res.status(422).json({ ok: false, message: "Phone number is too long." });
    if (message.length > 1000) return res.status(422).json({ ok: false, message: "Please keep your note under 1000 characters." });

    if (!gymMailConfigured()) {
      console.error("Class request submitted but neither RESEND_API_KEY/MAIL_FROM nor SMTP_HOST is configured.");
      return res.status(500).json({ ok: false, message: "Could not send your request. Please try again later." });
    }
    try {
      await sendToGym({
        senderName: name,
        replyTo: email,
        subject: `Class request: ${type.name} — ${name}`,
        text:
          `Someone asked for a class to be scheduled on the website.\n\n` +
          `Class: ${type.name}\n\n` +
          `Name: ${name}\nEmail: ${email}\nPhone: ${phone || "(not given)"}\n\n` +
          `When works for them:\n${message || "(no preference given)"}\n\n` +
          `Reply to this email to answer them. Add the class to the calendar in the admin panel under Classes.\n`,
      });
    } catch (err) {
      console.error("Failed to email class request:", err);
      return res.status(500).json({ ok: false, message: "Could not send your request. Please try again later." });
    }
    res.json({ ok: true, message: "Thanks! We've got your request and will be in touch." });
  } catch (err) {
    next(err);
  }
});

router.post("/:id/signups", signupLimiter, async (req, res, next) => {
  try {
    const session = findSession(req.params.id);
    if (!session || !isListed(session)) return res.status(404).json({ ok: false, message: "That class isn't on the schedule." });
    if (!isOpen(session)) return res.status(409).json({ ok: false, message: "Sign-ups for this class have closed." });
    const { signup, alreadySignedUp } = await createSignup(session.id, req.body || {});
    const counts = await countSignups();
    if (!alreadySignedUp) emailSignup(session, signup, counts[session.id] || 0);
    res.status(alreadySignedUp ? 200 : 201).json({
      ok: true,
      alreadySignedUp,
      message: alreadySignedUp ? "You're already signed up for this class — see you there!" : "You're signed up — see you there!",
      session: publicSession(session, counts[session.id] || 0),
    });
  } catch (err) {
    next(err);
  }
});

export default router;

// Admin: /api/admin/class-signups (mounted behind requireAdmin)
export const adminClassSignupRoutes = Router();

adminClassSignupRoutes.get("/", async (_req, res, next) => {
  try {
    const signups = await listSignups();
    const sessions = [...CLASS_SESSIONS]
      .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt))
      .map((session) => ({
        ...publicSession(session, signups.filter((signup) => signup.sessionId === session.id).length),
        signups: signups.filter((signup) => signup.sessionId === session.id),
      }));
    res.json({ ok: true, sessions });
  } catch (err) {
    next(err);
  }
});

adminClassSignupRoutes.delete("/:id", async (req, res, next) => {
  try {
    if (!(await deleteSignup(req.params.id))) return res.status(404).json({ ok: false, message: "Sign-up not found." });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
