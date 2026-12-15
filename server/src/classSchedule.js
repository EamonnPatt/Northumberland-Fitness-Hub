// Classes people can sign up for on the website. Add a session here to open
// sign-ups for it; it disappears from the site an hour after it starts.
// `capacity` is the target head count: the site shows spots left, but sign-ups
// past it are still accepted.
// `startsAt` is gym-local time (Eastern), written with its UTC offset:
// -05:00 in winter (EST), -04:00 in summer (EDT).
export const CLASS_SESSIONS = [
  {
    id: "free-class-2026-12-16-1800",
    name: "Free Class",
    description: "Our first class! Free for everyone — no membership needed.",
    startsAt: "2026-12-16T18:00:00-05:00",
    durationMinutes: 60,
    capacity: 40,
    free: true,
  },
];

export function findSession(id) {
  return CLASS_SESSIONS.find((session) => session.id === id) || null;
}

// Sign-ups close when the class starts; the class stays listed until an hour after.
export function isOpen(session, now = Date.now()) {
  return Date.parse(session.startsAt) > now;
}

export function isListed(session, now = Date.now()) {
  return Date.parse(session.startsAt) + 60 * 60 * 1000 > now;
}
