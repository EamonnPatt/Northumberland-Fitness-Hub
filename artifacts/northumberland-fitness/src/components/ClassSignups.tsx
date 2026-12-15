import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Spinner } from "@/components/ui/spinner";
import { formatClassDay, formatClassTime, type ClassSession } from "@/components/ClassSchedule";
import { Download, RefreshCw, Search, Trash2 } from "lucide-react";

type Signup = { _id: string; sessionId: string; name: string; phone: string; email: string; createdAt: string };
type SessionWithSignups = ClassSession & { signups: Signup[] };

function formatTimestamp(value: string) {
  return new Date(value).toLocaleString("en-CA", {
    timeZone: "America/Toronto",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function matches(signup: Signup, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const digits = q.replace(/\D/g, "");
  return (
    signup.name.toLowerCase().includes(q) ||
    signup.email.toLowerCase().includes(q) ||
    (digits.length > 0 && signup.phone.replace(/\D/g, "").includes(digits))
  );
}

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

// Everyone, every class, as a spreadsheet-friendly file.
function downloadCsv(sessions: SessionWithSignups[]) {
  const lines = [["Class", "Date", "Time", "Name", "Phone", "Email", "Signed up"].map(csvCell).join(",")];
  for (const session of sessions) {
    for (const signup of session.signups) {
      lines.push(
        [
          session.name,
          formatClassDay(session.startsAt),
          formatClassTime(session.startsAt),
          signup.name,
          signup.phone,
          signup.email,
          formatTimestamp(signup.createdAt),
        ]
          .map(csvCell)
          .join(","),
      );
    }
  }
  const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "class-signups.csv";
  link.click();
  URL.revokeObjectURL(url);
}

// Who signed up on the website for each class in server/src/classSchedule.js, newest class first.
export default function ClassSignups() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<SessionWithSignups[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch("/api/admin/class-signups");
      setSessions(data.sessions);
    } catch (err) {
      toast({
        title: "Couldn't load sign-ups",
        description: err instanceof Error ? err.message : "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(signup: Signup) {
    if (!window.confirm(`Remove ${signup.name} from this class?`)) return;
    try {
      await apiFetch(`/api/admin/class-signups/${signup._id}`, { method: "DELETE" });
      setSessions(
        (list) =>
          list?.map((session) =>
            session.id === signup.sessionId
              ? {
                  ...session,
                  signedUp: session.signedUp - 1,
                  signups: session.signups.filter((s) => s._id !== signup._id),
                }
              : session,
          ) ?? null,
      );
    } catch (err) {
      toast({
        title: "Couldn't remove sign-up",
        description: err instanceof Error ? err.message : "Something went wrong.",
        variant: "destructive",
      });
    }
  }

  if (!sessions) {
    return (
      <div className="flex justify-center py-10">
        <Spinner className="size-8" />
      </div>
    );
  }

  const totalSignups = sessions.reduce((sum, session) => sum + session.signups.length, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, phone or email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9 bg-white"
          />
        </div>
        <p className="text-muted-foreground">
          {totalSignups} {totalSignups === 1 ? "person" : "people"} signed up in all
        </p>
        <Button variant="outline" onClick={() => downloadCsv(sessions)} disabled={totalSignups === 0} className="gap-2">
          <Download className="w-4 h-4" /> Download CSV
        </Button>
        <Button variant="outline" onClick={load} disabled={loading} className="gap-2">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>
      {sessions.length === 0 && <p className="text-muted-foreground">No classes are scheduled.</p>}
      {sessions.map((session) => {
        const shown = session.signups.filter((signup) => matches(signup, query));
        return (
        <Card key={session.id}>
          <CardContent className="p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <div>
                <h2 className="text-2xl font-serif text-secondary">{session.name}</h2>
                <p className="text-muted-foreground">
                  {formatClassDay(session.startsAt)} at {formatClassTime(session.startsAt)}
                  {session.open ? "" : " · sign-ups closed"}
                </p>
              </div>
              <p
                className={`text-lg font-bold ${session.signedUp > session.capacity ? "text-destructive" : "text-primary"}`}
              >
                {session.signedUp} / {session.capacity} signed up
              </p>
            </div>
            {session.signups.length === 0 ? (
              <p className="text-muted-foreground">No sign-ups yet.</p>
            ) : shown.length === 0 ? (
              <p className="text-muted-foreground">No one in this class matches “{query.trim()}”.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Signed up</TableHead>
                      <TableHead className="w-12" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shown.map((signup) => (
                      <TableRow key={signup._id}>
                        <TableCell className="text-muted-foreground">{session.signups.indexOf(signup) + 1}</TableCell>
                        <TableCell className="font-medium">{signup.name}</TableCell>
                        <TableCell>
                          <a href={`tel:${signup.phone}`} className="hover:underline">
                            {signup.phone}
                          </a>
                        </TableCell>
                        <TableCell>
                          <a href={`mailto:${signup.email}`} className="hover:underline">
                            {signup.email}
                          </a>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{formatTimestamp(signup.createdAt)}</TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => remove(signup)}
                            aria-label={`Remove ${signup.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
        );
      })}
    </div>
  );
}
