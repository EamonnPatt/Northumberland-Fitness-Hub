import { CHRISTMAS_THEME_UNTIL, HOLIDAY_HOURS, IS_ADMIN_SITE } from "@/lib/site-mode";

// All checked when the page loads.

// Today in the gym's time zone, as YYYY-MM-DD.
export function gymToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
}

export const IS_CHRISTMAS =
  !IS_ADMIN_SITE && Boolean(CHRISTMAS_THEME_UNTIL) && Date.now() < Date.parse(CHRISTMAS_THEME_UNTIL);

export const SHOW_HOLIDAY_HOURS = gymToday() <= HOLIDAY_HOURS.to;

// "Monday, December 21" for a YYYY-MM-DD date.
function longDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function shortDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric" });
}

function nextDay(date: string) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

export const HOLIDAY_RANGE = `${longDay(HOLIDAY_HOURS.from)} – ${longDay(HOLIDAY_HOURS.to)}`;
export const HOLIDAY_RANGE_SHORT = `${shortDay(HOLIDAY_HOURS.from)} – ${shortDay(HOLIDAY_HOURS.to)}`;
export const REGULAR_HOURS_RETURN = longDay(nextDay(HOLIDAY_HOURS.to));
