import React, { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarDays, CheckCircle2, Send } from "lucide-react";
import { formatClassClock } from "@/components/ClassCalendar";
import { CLASS_PRICES, ZUMBA_SCHEDULE } from "@/lib/site-mode";

export type ClassType = { name: string; description: string };

// Zumba runs weekly, so its card shows the schedule instead of a request button.
const isZumba = (type: ClassType) => type.name.trim().toLowerCase() === ZUMBA_SCHEDULE.name.toLowerCase();

const emptyForm = { name: "", email: "", phone: "", message: "" };

// Asks the gym to schedule a class; the server emails it to the gym inbox.
function RequestDialog({ classType, onClose }: { classType: ClassType | null; onClose: () => void }) {
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  function close() {
    onClose();
    setError("");
    setDone("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!classType) return;
    setSubmitting(true);
    setError("");
    try {
      const data = await apiFetch("/api/classes/requests", {
        method: "POST",
        body: JSON.stringify({ classType: classType.name, ...form }),
      });
      setDone(data.message);
      setForm(emptyForm);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={classType !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="rounded-none border-t-8 border-primary sm:max-w-lg">
        {done ? (
          <div className="flex flex-col items-center text-center gap-4 py-6" data-testid="class-request-success">
            <CheckCircle2 className="w-14 h-14 text-primary" />
            <DialogTitle className="text-2xl font-serif uppercase text-secondary">{done}</DialogTitle>
            <DialogDescription>We'll reach out about scheduling {classType?.name}.</DialogDescription>
            <Button className="rounded-none uppercase font-bold tracking-wider" onClick={close}>
              Close
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-2xl font-serif uppercase text-secondary">Request {classType?.name}</DialogTitle>
              <DialogDescription>
                Classes are free for members and {CLASS_PRICES.nonMember} for non-members. Let us know you'd like this
                class on the schedule and when suits you, and we'll get back to you by email.
              </DialogDescription>
            </DialogHeader>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <Input
                placeholder="Your Name"
                autoComplete="name"
                required
                maxLength={120}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="h-12 rounded-none"
                data-testid="class-request-name"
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
                data-testid="class-request-email"
              />
              <Input
                placeholder="Phone Number (optional)"
                type="tel"
                autoComplete="tel"
                maxLength={40}
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                className="h-12 rounded-none"
                data-testid="class-request-phone"
              />
              <Textarea
                placeholder="What days and times work for you? (optional)"
                maxLength={1000}
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                className="rounded-none min-h-24"
                data-testid="class-request-message"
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
                data-testid="class-request-submit"
              >
                {submitting ? "Sending…" : "Send Request"}
              </Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// The kinds of class the gym runs, side by side (scrolling sideways when they
// don't fit), each with a button to ask for it to be scheduled.
export default function ClassTypes({ types }: { types: ClassType[] }) {
  const [requesting, setRequesting] = useState<ClassType | null>(null);

  if (types.length === 0) return null;

  return (
    <div>
      <h3 className="text-3xl font-serif text-secondary uppercase text-center mb-8">Our Classes</h3>
      <div className="overflow-x-auto pb-4 -mx-4 px-4 snap-x snap-mandatory" data-testid="class-types">
        <div className="flex gap-6 w-max mx-auto">
          {types.map((type) => (
            <div
              key={type.name}
              className="w-72 shrink-0 snap-start flex flex-col bg-secondary text-white border-t-8 border-primary p-6 shadow-lg"
              data-testid="class-type"
            >
              <span className="self-start mb-3 px-2 py-0.5 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider">
                Free for members · {CLASS_PRICES.nonMember} non-members
              </span>
              <h4 className="text-2xl font-serif uppercase text-white mb-2">{type.name}</h4>
              {type.description && <p className="text-white/80 mb-6">{type.description}</p>}
              {isZumba(type) ? (
                <div className="mt-auto border-t border-white/20 pt-4 space-y-2" data-testid="zumba-schedule">
                  <p className="flex items-center gap-2 font-bold uppercase tracking-wider text-white">
                    <CalendarDays className="w-4 h-4 text-primary shrink-0" />
                    {ZUMBA_SCHEDULE.dayLabel} at {formatClassClock(ZUMBA_SCHEDULE.time)}
                  </p>
                  <p className="text-sm text-white/80">Every week, starting {ZUMBA_SCHEDULE.startsLabel}</p>
                  <p className="text-sm text-white/80">
                    <span className="font-bold text-white">Members:</span> {CLASS_PRICES.member} ·{" "}
                    <span className="font-bold text-white">Non-members:</span> {CLASS_PRICES.nonMember}
                  </p>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="mt-auto rounded-none uppercase font-bold tracking-wider bg-transparent text-white border-primary hover:bg-primary hover:text-primary-foreground"
                  onClick={() => setRequesting(type)}
                  data-testid="class-type-request"
                >
                  <Send className="w-4 h-4 mr-2" /> Request This Class
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
      <RequestDialog classType={requesting} onClose={() => setRequesting(null)} />
    </div>
  );
}
