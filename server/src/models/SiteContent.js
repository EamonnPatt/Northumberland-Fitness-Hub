import { pool } from "../db.js";

const CONTENT_KEY = "site";

// Fields each section's items keep; required ones must be non-empty strings.
// `classes` is the class calendar: one entry per scheduled class, with `date`
// as YYYY-MM-DD and `time` as 24-hour HH:MM (gym-local). `classTypes` are the
// kinds of class shown above the calendar, each with a request button.
const SECTIONS = {
  hero: { title: true, subtitle: false, image: true },
  hours: { day: true, hours: true },
  classes: { name: true, date: true, time: true, instructor: false },
  classTypes: { name: true, description: false },
  pricing: { id: true, name: true, price: true, description: false, link: false },
};

// Database column for each section.
const COLUMNS = { hero: "hero", hours: "hours", classes: "classes", classTypes: "class_types", pricing: "pricing" };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isValidDate(value) {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Calendar entries saved before the calendar existed were weekly rows
// ({ day: "Monday" }); they have no date, so they are dropped.
function isCalendarEntry(item) {
  return isValidDate(item?.date ?? "") && TIME_PATTERN.test(item?.time ?? "");
}

export class ContentValidationError extends Error {
  status = 422;
}

// Keeps only the known string fields of each item, like the old Mongoose schemas.
function cleanSection(name, items) {
  if (!Array.isArray(items)) {
    throw new ContentValidationError(`${name} must be a list.`);
  }
  return items.map((item, index) => {
    const clean = {};
    for (const [field, required] of Object.entries(SECTIONS[name])) {
      const value = item?.[field];
      if (required && (typeof value !== "string" || value === "")) {
        throw new ContentValidationError(`${name} item ${index + 1} is missing ${field}.`);
      }
      clean[field] = value == null ? "" : String(value).trim();
    }
    if (name === "classes" && !isValidDate(clean.date)) {
      throw new ContentValidationError(`${clean.name}: pick a date for the class.`);
    }
    if (name === "classes" && !TIME_PATTERN.test(clean.time)) {
      throw new ContentValidationError(`${clean.name} on ${clean.date}: pick a start time.`);
    }
    if (name === "pricing" && clean.link && !/^https?:\/\//i.test(clean.link)) {
      throw new ContentValidationError(`${clean.name || `pricing item ${index + 1}`}: the link must start with http:// or https://.`);
    }
    return clean;
  });
}

function sortCalendar(entries) {
  return [...entries].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

function rowToContent(row) {
  return {
    key: row.content_key,
    hero: JSON.parse(row.hero),
    hours: JSON.parse(row.hours),
    classes: sortCalendar(JSON.parse(row.classes).filter(isCalendarEntry)),
    // NULL until class types are first saved.
    classTypes: row.class_types ? JSON.parse(row.class_types) : DEFAULT_CONTENT.classTypes,
    pricing: withDefaultTiers(JSON.parse(row.pricing)),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const DEFAULT_CONTENT = {
  hero: [
    {
      title: "Feel Better. Move Better.\nLive Stronger",
      subtitle: "Premium Equipment. Safe Environment. Supportive Community",
      image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=2070&auto=format&fit=crop",
    },
    {
      title: "Progress Starts The Moment You Show Up",
      subtitle: "Your Journey. Your Pace. Your Progress.",
      image: "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=2070&auto=format&fit=crop",
    },
    {
      title: "Push Past Limits.\nBuild What Lasts.",
      subtitle: "Every Repetition Builds the Future you Want",
      image: "https://images.unsplash.com/photo-1540497077202-7c8a3999166f?q=80&w=2070&auto=format&fit=crop",
    },
  ],
  hours: [
    { day: "Monday", hours: "5:00 AM — 10:00 PM" },
    { day: "Tuesday", hours: "5:00 AM — 10:00 PM" },
    { day: "Wednesday", hours: "5:00 AM — 10:00 PM" },
    { day: "Thursday", hours: "5:00 AM — 10:00 PM" },
    { day: "Friday", hours: "5:00 AM — 9:00 PM" },
    { day: "Saturday", hours: "8:00 AM — 9:00 PM" },
    { day: "Sunday", hours: "8:00 AM — 9:00 PM" },
  ],
  classes: [],
  classTypes: [
    { name: "HIIT Blast", description: "High-intensity intervals that build strength and conditioning." },
    { name: "Spin", description: "Indoor cycling to music, for every fitness level." },
    { name: "Mobility & Core", description: "Stretching, mobility work and core strength." },
  ],
  pricing: [
    { id: "regular", name: "Individual", price: "60.00", description: "Full access for one member", link: "" },
    { id: "group", name: "Group", price: "225.00", description: "Up to 5 people, billed to one person", link: "" },
    { id: "sweat-hearts", name: "Couples", price: "110.00", description: "Full access for two — gym and classes", link: "" },
    { id: "daily-pass", name: "Daily Pass", price: "15.00", description: "Full access for one day", link: "" },
    { id: "weekly-pass", name: "Weekly Pass", price: "40.00", description: "Full access for one week", link: "" },
    { id: "monthly-pass", name: "Monthly Pass", price: "80.00", description: "Full access for one month", link: "" },
    { id: "student", name: "Student", price: "35.00", description: "Full access for one student, ages 10–16", link: "" },
  ],
};

// The membership plans are fixed (the site lays them out in code); only their
// name, price, description and link are editable. Always returns exactly the
// default plans, so content saved before this change (basic/premium/elite)
// is replaced by them instead of showing plans the site doesn't have.
function withDefaultTiers(stored) {
  return DEFAULT_CONTENT.pricing.map((tier) => ({ ...tier, ...stored.find((item) => item.id === tier.id) }));
}

export async function getOrCreateSiteContent() {
  const [rows] = await pool.query("SELECT * FROM site_content WHERE content_key = ?", [CONTENT_KEY]);
  if (rows[0]) return rowToContent(rows[0]);
  await saveSiteContent(DEFAULT_CONTENT, { onlyIfMissing: true });
  return getOrCreateSiteContent();
}

// Replaces the given sections (hero, hours, classes, classTypes, pricing); sections left
// out keep their current value. `createdAt`/`updatedAt` are only passed when
// importing existing content.
export async function saveSiteContent(sections, { onlyIfMissing = false, createdAt, updatedAt } = {}) {
  const now = new Date();
  const values = {};
  for (const name of Object.keys(SECTIONS)) {
    if (sections[name] === undefined) continue;
    let items = cleanSection(name, sections[name]);
    if (name === "classes") items = sortCalendar(items);
    values[COLUMNS[name]] = JSON.stringify(items);
  }
  if (onlyIfMissing) {
    const row = {
      content_key: CONTENT_KEY,
      ...Object.fromEntries(Object.keys(SECTIONS).map((name) => [COLUMNS[name], "[]"])),
      ...values,
      created_at: createdAt || now,
      updated_at: updatedAt || now,
    };
    await pool.query("INSERT IGNORE INTO site_content SET ?", [row]);
    return;
  }
  await getOrCreateSiteContent();
  await pool.query("UPDATE site_content SET ? WHERE content_key = ?", [{ ...values, updated_at: updatedAt || now }, CONTENT_KEY]);
}
