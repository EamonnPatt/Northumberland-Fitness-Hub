import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { CalendarDays, CheckCircle2, Clock, Users } from "lucide-react";

export type ClassSession = {
  id: string;
  name: string;
  description: string;
  startsAt: string;
  durationMinutes: number;
  capacity: number;
  free: boolean;
  signedUp: number;
  open: boolean;
};

const GYM_TIME_ZONE = "America/Toronto";

// Online waiver everyone signs before taking a class.
export const WAIVER_URL = "https://sign.northumberlandfitness.com/";

// Shown in the gym's time zone whatever the visitor's computer is set to.
export function formatClassDay(startsAt: string) {
  return new Date(startsAt).toLocaleDateString("en-CA", {
    timeZone: GYM_TIME_ZONE,
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function formatClassTime(startsAt: string) {
  return new Date(startsAt).toLocaleTimeString("en-US", {
    timeZone: GYM_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  });
}

const emptyForm = { name: "", phone: "", email: "" };

// Sign-ups never close for being full: past capacity the class keeps taking names.
function spotsLabel(session: ClassSession) {
  const left = session.capacity - session.signedUp;
  if (left > 0) return `${left} of ${session.capacity} spots left`;
  return `${session.signedUp} signed up — there's still room, join in!`;
}

function SessionCard({ session, onUpdated }: { session: ClassSession; onUpdated: (session: ClassSession) => void }) {
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const data = await apiFetch(`/api/classes/${encodeURIComponent(session.id)}/signups`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      setDone(data.message);
      setForm(emptyForm);
      if (data.session) onUpdated(data.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const fill = Math.min(100, (session.signedUp / session.capacity) * 100);

  return (
    <div className="grid md:grid-cols-2 bg-white shadow-xl border-t-8 border-primary" data-testid={`class-session-${session.id}`}>
      <div className="p-8 md:p-10 bg-secondary text-white flex flex-col">
        {session.free && (
          <span className="self-start mb-4 px-3 py-1 bg-primary text-primary-foreground text-sm font-bold uppercase tracking-wider">
            Free
          </span>
        )}
        <h3 className="text-3xl md:text-4xl font-serif text-white mb-3">{session.name}</h3>
        {session.description && <p className="text-white/80 mb-6">{session.description}</p>}
        <div className="space-y-3 mb-8">
          <p className="flex items-center gap-3 text-lg">
            <CalendarDays className="w-5 h-5 text-primary shrink-0" /> {formatClassDay(session.startsAt)}
          </p>
          <p className="flex items-center gap-3 text-lg">
            <Clock className="w-5 h-5 text-primary shrink-0" /> {formatClassTime(session.startsAt)}
          </p>
        </div>
        <div className="mt-auto">
          <p className="flex items-center gap-2 font-semibold mb-2" data-testid="class-spots">
            <Users className="w-5 h-5 text-primary shrink-0" /> {spotsLabel(session)}
          </p>
          <div className="h-2 bg-white/15">
            <div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${fill}%` }} />
          </div>
        </div>
      </div>

      <div className="p-8 md:p-10">
        {done ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-4" data-testid="class-signup-success">
            <CheckCircle2 className="w-14 h-14 text-primary" />
            <p className="text-2xl font-serif uppercase text-secondary">{done}</p>
            <p className="text-muted-foreground">
              {formatClassDay(session.startsAt)} at {formatClassTime(session.startsAt)}
            </p>
            <p className="text-secondary">To enjoy classes, please sign the waiver before you come in.</p>
            <Button asChild className="rounded-none uppercase font-bold tracking-wider">
              <a href={WAIVER_URL} target="_blank" rel="noopener noreferrer" data-testid="class-signup-waiver">
                Sign the Waiver
              </a>
            </Button>
            <Button variant="outline" className="rounded-none uppercase font-bold tracking-wider" onClick={() => setDone("")}>
              Sign up someone else
            </Button>
          </div>
        ) : !session.open ? (
          <div className="h-full flex items-center justify-center text-center">
            <p className="text-xl font-serif uppercase text-secondary">Sign-ups for this class have closed.</p>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <h4 className="text-2xl font-serif uppercase text-secondary">Reserve your spot</h4>
            <Input
              placeholder="Your Name"
              autoComplete="name"
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="h-12 rounded-none"
              data-testid="class-signup-name"
            />
            <Input
              placeholder="Phone Number"
              type="tel"
              autoComplete="tel"
              required
              maxLength={40}
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="h-12 rounded-none"
              data-testid="class-signup-phone"
            />
            <Input
              placeholder="Email"
              type="email"
              autoComplete="email"
              required
              maxLength={255}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="h-12 rounded-none"
              data-testid="class-signup-email"
            />
            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={submitting}
              className="w-full rounded-none h-12 uppercase font-bold tracking-wider"
              data-testid="class-signup-submit"
            >
              {submitting ? "Signing up…" : "Sign Me Up"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

// Upcoming classes from /api/classes with a sign-up form for each. Renders
// nothing when there are none, so the timetable below can take over.
export default function ClassSchedule({ onLoaded }: { onLoaded?: (count: number) => void }) {
  const [sessions, setSessions] = useState<ClassSession[] | null>(null);

  useEffect(() => {
    apiFetch("/api/classes")
      .then((data) => setSessions(Array.isArray(data.sessions) ? data.sessions : []))
      .catch(() => setSessions([]));
  }, []);

  useEffect(() => {
    if (sessions) onLoaded?.(sessions.length);
  }, [sessions, onLoaded]);

  if (!sessions) {
    return (
      <div className="flex justify-center py-10">
        <Spinner className="size-8" />
      </div>
    );
  }
  if (sessions.length === 0) return null;

  return (
    <motion.div
      className="max-w-5xl mx-auto space-y-10"
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      {sessions.map((session) => (
        <SessionCard
          key={session.id}
          session={session}
          onUpdated={(updated) => setSessions((list) => list?.map((s) => (s.id === updated.id ? updated : s)) ?? null)}
        />
      ))}
    </motion.div>
  );
}
