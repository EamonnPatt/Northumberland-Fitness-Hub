import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

// One scheduled class from the admin panel: `date` is YYYY-MM-DD and `time`
// is 24-hour HH:MM, both gym-local.
export type CalendarClass = { name: string; date: string; time: string; instructor: string };

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Today in the gym's time zone, as YYYY-MM-DD.
function gymToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
}

export function formatClassClock(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

const pad = (n: number) => String(n).padStart(2, "0");

// Adds a weekly class (ZUMBA_SCHEDULE in lib/site-mode.ts) to the admin's calendar entries
// for a year from its start, skipping any day the admin already has that class on.
export function withWeeklyClass(
  classes: CalendarClass[],
  weekly: { name: string; weekday: number; time: string; starts: string },
): CalendarClass[] {
  const name = weekly.name.toLowerCase();
  const taken = new Set(classes.filter((cls) => cls.name.trim().toLowerCase() === name).map((cls) => cls.date));
  const extra: CalendarClass[] = [];
  const day = new Date(`${weekly.starts}T00:00:00Z`);
  while (day.getUTCDay() !== weekly.weekday) day.setUTCDate(day.getUTCDate() + 1);
  for (let week = 0; week < 52; week++, day.setUTCDate(day.getUTCDate() + 7)) {
    const date = day.toISOString().slice(0, 10);
    if (!taken.has(date)) extra.push({ name: weekly.name, date, time: weekly.time, instructor: "" });
  }
  return [...classes, ...extra].sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

function monthLabel(year: number, month: number) {
  return new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-CA", { timeZone: "UTC", month: "long", year: "numeric" });
}

function dayLabel(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-CA", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

// Month view of the scheduled classes. On phones the day cells only show a
// dot, and the month's classes are listed under the grid.
export default function ClassCalendar({ classes }: { classes: CalendarClass[] }) {
  const today = gymToday();
  const [todayYear, todayMonth] = today.split("-").map(Number);
  const [view, setView] = useState({ year: todayYear, month: todayMonth - 1 });

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarClass[]>();
    for (const cls of classes) map.set(cls.date, [...(map.get(cls.date) ?? []), cls]);
    return map;
  }, [classes]);

  const monthPrefix = `${view.year}-${pad(view.month + 1)}-`;
  const monthClasses = classes.filter((cls) => cls.date.startsWith(monthPrefix));
  const firstWeekday = new Date(Date.UTC(view.year, view.month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${monthPrefix}${pad(i + 1)}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const atCurrentMonth = view.year === todayYear && view.month === todayMonth - 1;
  const hasUpcoming = classes.some((cls) => cls.date >= today);

  function shift(delta: number) {
    setView(({ year, month }) => {
      const next = new Date(Date.UTC(year, month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  }

  return (
    <div className="max-w-5xl mx-auto" data-testid="class-calendar">
      <h3 className="text-3xl font-serif text-secondary uppercase text-center mb-8">Class Calendar</h3>
      <div className="bg-white shadow-xl border-t-8 border-primary">
        <div className="flex items-center justify-between px-4 py-3 bg-secondary text-white">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10 hover:text-white disabled:opacity-30"
            disabled={atCurrentMonth}
            onClick={() => shift(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <p className="text-xl font-serif uppercase tracking-wider" data-testid="class-calendar-month">
            {monthLabel(view.year, view.month)}
          </p>
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10 hover:text-white"
            onClick={() => shift(1)}
            aria-label="Next month"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>

        <div className="grid grid-cols-7 border-b border-border">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2 text-center text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((date, idx) => {
            const dayClasses = date ? byDate.get(date) ?? [] : [];
            const isPast = date !== null && date < today;
            return (
              <div
                key={date ?? `blank-${idx}`}
                className={`min-h-14 sm:min-h-28 border-b border-r border-border p-1 sm:p-2 ${idx % 7 === 0 ? "border-l" : ""} ${
                  date ? (isPast ? "bg-muted/60" : "bg-white") : "bg-muted/30"
                }`}
              >
                {date && (
                  <>
                    <span
                      className={`inline-flex w-7 h-7 items-center justify-center text-sm font-semibold ${
                        date === today ? "bg-primary text-primary-foreground" : isPast ? "text-muted-foreground" : "text-secondary"
                      }`}
                    >
                      {Number(date.slice(8))}
                    </span>
                    {dayClasses.length > 0 && <span className="sm:hidden block w-2 h-2 mx-auto mt-1 rounded-full bg-primary" />}
                    <div className="hidden sm:block space-y-1 mt-1">
                      {dayClasses.map((cls, i) => (
                        <div
                          key={i}
                          className="bg-primary/15 border-l-4 border-primary px-1.5 py-1 text-xs leading-tight text-secondary"
                          title={cls.instructor ? `with ${cls.instructor}` : undefined}
                          data-testid="class-calendar-entry"
                        >
                          <span className="font-bold">{formatClassClock(cls.time)}</span> {cls.name}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {monthClasses.length > 0 ? (
          <ul className="sm:hidden divide-y divide-border">
            {monthClasses.map((cls, i) => (
              <li key={i} className="px-4 py-3">
                <p className="font-semibold text-secondary">{cls.name}</p>
                <p className="text-sm text-muted-foreground">
                  {dayLabel(cls.date)} · {formatClassClock(cls.time)}
                  {cls.instructor && ` · with ${cls.instructor}`}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-6 py-8 text-center text-muted-foreground" data-testid="class-calendar-empty">
            {hasUpcoming
              ? `No classes scheduled in ${monthLabel(view.year, view.month)}. Use the arrows to see other months.`
              : "No classes are scheduled yet. Want one? Request it above and we'll let you know when it's on."}
          </p>
        )}
      </div>
    </div>
  );
}
