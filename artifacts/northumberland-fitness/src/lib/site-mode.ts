// Set VITE_ADMIN_SITE=true when building the admin.northumberlandfitness.com
// bundle. Same codebase, same API — just a different route table and no
// public/marketing pages, so admin login lives on its own site entirely.
export const IS_ADMIN_SITE = import.meta.env.VITE_ADMIN_SITE === "true";

// Memberships are sold through FLiiP, so member accounts on this site are
// hidden. Flip to true to bring back /login, /register and /account.
export const MEMBER_ACCOUNTS_ENABLED = false;

// Free Class Day banner at the top of every page; it hides itself once this moment passes
// (midnight Eastern after the free day). Set to "" to hide it now.
export const FREE_CLASS_BANNER_UNTIL = "2026-12-17T00:00:00-05:00";

// Hides the "Specialized Programs" section and its navbar/footer links. Flip to true to show it again.
export const SHOW_PROGRAMS = false;

// General FLiiP page where the buyer picks a plan: the "Buy a Membership" button and plan cards without their own link.
export const MEMBERSHIP_SALES_URL = "https://northumberland.fliipapp.com/user/register/buy_membership/1/71597";

// FLiiP checkout for the Individual membership, which the navbar banner sends visitors to.
export const INDIVIDUAL_MEMBERSHIP_URL = "https://northumberland.fliipapp.com/user/register/buy_membership/1/72022";

// Holiday hours, shown beside the regular hours until the last day ends. Dates are gym-local
// (Eastern) and inclusive.
export const HOLIDAY_HOURS = { from: "2026-12-21", to: "2027-01-07", hours: "8:00 AM — 8:00 PM" };

// Days inside the holiday period with their own hours, listed under the holiday hours.
export const HOLIDAY_EXCEPTIONS = [
  { name: "Christmas Eve", date: "Dec 24", hours: "8:00 AM — 12:00 PM" },
  { name: "Christmas Day", date: "Dec 25", hours: "Closed" },
  { name: "Boxing Day", date: "Dec 26", hours: "8:00 AM — 8:00 PM" },
  { name: "New Year's Eve", date: "Dec 31", hours: "8:00 AM — 2:00 PM" },
  { name: "New Year's Day", date: "Jan 1", hours: "8:00 AM — 8:00 PM" },
];

// What every class costs, shown on the class cards and the notice above them.
export const CLASS_PRICES = { member: "Free", nonMember: "$10" };

// Weekly Zumba. Its class card shows this schedule in place of a request button, and the
// class calendar lists it every week from `starts` (a gym-local YYYY-MM-DD on `weekday`,
// 0 = Sunday … 6 = Saturday). `time` is 24-hour HH:MM.
export const ZUMBA_SCHEDULE = {
  name: "Zumba",
  weekday: 3,
  dayLabel: "Wednesdays",
  time: "18:00",
  starts: "2027-01-06",
  startsLabel: "January 6",
};

// Christmas look on the public site (red accents, falling snow, holiday banner) until this
// moment. Set to "" to turn it off now.
export const CHRISTMAS_THEME_UNTIL = "2027-01-08T00:00:00-05:00";
