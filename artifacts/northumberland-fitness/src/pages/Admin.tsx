import React, { useEffect, useState } from "react";
import AdminHeader from "@/components/AdminHeader";
import ProvisionalMemberships from "@/components/ProvisionalMemberships";
import ClassSignups from "@/components/ClassSignups";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Plus, Trash2 } from "lucide-react";

type HeroSlide = { title: string; subtitle: string; image: string };
type HoursRow = { day: string; hours: string };
// A scheduled class on the calendar: date is YYYY-MM-DD, time is 24-hour HH:MM.
type ClassRow = { name: string; date: string; time: string; instructor: string };
type ClassTypeRow = { name: string; description: string };
type PricingTier = { id: string; name: string; price: string; description: string; link: string };

type SiteContent = {
  hero: HeroSlide[];
  hours: HoursRow[];
  classes: ClassRow[];
  classTypes: ClassTypeRow[];
  pricing: PricingTier[];
};

type MemberRow = {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  membership: string;
  sex: string;
  ageRange?: string | null;
  role: string;
  createdAt: string;
};

export default function Admin() {
  const { toast } = useToast();
  const [content, setContent] = useState<SiteContent | null>(null);
  const [members, setMembers] = useState<MemberRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([apiFetch("/api/content"), apiFetch("/api/admin/users")])
      .then(([contentData, usersData]) => {
        setContent(contentData.content);
        setMembers(usersData.users);
      })
      .catch((err) =>
        toast({
          title: "Couldn't load admin data",
          description: err instanceof Error ? err.message : "Something went wrong.",
          variant: "destructive",
        }),
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveContent(next: SiteContent) {
    setSaving(true);
    try {
      const data = await apiFetch("/api/content", {
        method: "PUT",
        body: JSON.stringify(next),
      });
      setContent(data.content);
      toast({ title: "Saved", description: "Site content updated." });
    } catch (err) {
      toast({
        title: "Couldn't save",
        description: err instanceof Error ? err.message : "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(userId: string, role: string) {
    try {
      const data = await apiFetch(`/api/admin/users/${userId}/role`, {
        method: "PUT",
        body: JSON.stringify({ role }),
      });
      setMembers((prev) => prev?.map((m) => (m._id === userId ? data.user : m)) ?? null);
      toast({ title: "Updated", description: `${data.user.email} is now ${role}.` });
    } catch (err) {
      toast({
        title: "Couldn't update role",
        description: err instanceof Error ? err.message : "Something went wrong.",
        variant: "destructive",
      });
    }
  }

  if (loading || !content) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner className="size-8" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted">
      <AdminHeader />
      <div className="py-12 container mx-auto px-4 md:px-6">
        <h1 className="text-4xl font-serif text-secondary mb-8">Admin Panel</h1>

        <Tabs defaultValue="provisional">
          <TabsList className="mb-6 flex-wrap h-auto">
            <TabsTrigger value="provisional">Provisional Memberships</TabsTrigger>
            <TabsTrigger value="class-signups">Class Sign-ups</TabsTrigger>
            <TabsTrigger value="hours">Club Hours</TabsTrigger>
            <TabsTrigger value="hero">Homepage Text</TabsTrigger>
            <TabsTrigger value="classes">Classes</TabsTrigger>
            <TabsTrigger value="pricing">Pricing</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
          </TabsList>

          <TabsContent value="provisional">
            <ProvisionalMemberships pricing={content.pricing} />
          </TabsContent>

          <TabsContent value="class-signups">
            <ClassSignups />
          </TabsContent>

          <TabsContent value="hours">
            <HoursEditor rows={content.hours} saving={saving} onSave={(hours) => saveContent({ ...content, hours })} />
          </TabsContent>

          <TabsContent value="hero">
            <HeroEditor slides={content.hero} saving={saving} onSave={(hero) => saveContent({ ...content, hero })} />
          </TabsContent>

          <TabsContent value="classes" className="space-y-8">
            <ClassTypesEditor
              rows={content.classTypes}
              saving={saving}
              onSave={(classTypes) => saveContent({ ...content, classTypes })}
            />
            <ClassesEditor
              rows={content.classes}
              types={content.classTypes}
              saving={saving}
              onSave={(classes) => saveContent({ ...content, classes })}
            />
          </TabsContent>

          <TabsContent value="pricing">
            <PricingEditor
              tiers={content.pricing}
              saving={saving}
              onSave={(pricing) => saveContent({ ...content, pricing })}
            />
          </TabsContent>

          <TabsContent value="members">
            <MembersTable members={members ?? []} onChangeRole={changeRole} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function SaveBar({ saving, onSave }: { saving: boolean; onSave: () => void }) {
  return (
    <Button onClick={onSave} disabled={saving} className="mt-4" data-testid="admin-save">
      {saving ? "Saving…" : "Save Changes"}
    </Button>
  );
}

function HoursEditor({
  rows,
  saving,
  onSave,
}: {
  rows: HoursRow[];
  saving: boolean;
  onSave: (rows: HoursRow[]) => void;
}) {
  const [draft, setDraft] = useState(rows);

  return (
    <Card className="border-none shadow-lg">
      <CardContent className="p-6 space-y-3">
        {draft.map((row, idx) => (
          <div key={idx} className="grid grid-cols-2 gap-3">
            <Input
              value={row.day}
              onChange={(e) =>
                setDraft((d) => d.map((r, i) => (i === idx ? { ...r, day: e.target.value } : r)))
              }
            />
            <Input
              value={row.hours}
              onChange={(e) =>
                setDraft((d) => d.map((r, i) => (i === idx ? { ...r, hours: e.target.value } : r)))
              }
            />
          </div>
        ))}
        <SaveBar saving={saving} onSave={() => onSave(draft)} />
      </CardContent>
    </Card>
  );
}

function HeroEditor({
  slides,
  saving,
  onSave,
}: {
  slides: HeroSlide[];
  saving: boolean;
  onSave: (slides: HeroSlide[]) => void;
}) {
  const [draft, setDraft] = useState(slides);

  return (
    <div className="space-y-4">
      {draft.map((slide, idx) => (
        <Card key={idx} className="border-none shadow-lg">
          <CardContent className="p-6 space-y-3">
            <p className="text-sm font-semibold text-muted-foreground">Slide {idx + 1}</p>
            <Textarea
              placeholder="Title (use a line break for a two-line headline)"
              value={slide.title}
              onChange={(e) =>
                setDraft((d) => d.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s)))
              }
            />
            <Input
              placeholder="Subtitle"
              value={slide.subtitle}
              onChange={(e) =>
                setDraft((d) => d.map((s, i) => (i === idx ? { ...s, subtitle: e.target.value } : s)))
              }
            />
            <Input
              placeholder="Image URL"
              value={slide.image}
              onChange={(e) =>
                setDraft((d) => d.map((s, i) => (i === idx ? { ...s, image: e.target.value } : s)))
              }
            />
          </CardContent>
        </Card>
      ))}
      <SaveBar saving={saving} onSave={() => onSave(draft)} />
    </div>
  );
}

function ClassTypesEditor({
  rows,
  saving,
  onSave,
}: {
  rows: ClassTypeRow[];
  saving: boolean;
  onSave: (rows: ClassTypeRow[]) => void;
}) {
  const [draft, setDraft] = useState(rows);

  function update(idx: number, patch: Partial<ClassTypeRow>) {
    setDraft((d) => d.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }

  return (
    <div className="space-y-3">
      <h2 className="text-xl font-serif text-secondary uppercase">Class Types</h2>
      <p className="text-sm text-muted-foreground">
        Shown side by side on the site, each with a Request This Class button that emails the gym.
      </p>
      <Card className="border-none shadow-lg">
        <CardContent className="p-6 space-y-3">
          {draft.map((row, idx) => (
            <div key={idx} className="grid sm:grid-cols-[14rem_1fr_auto] gap-3 items-center">
              <Input
                placeholder="Class name"
                value={row.name}
                onChange={(e) => update(idx, { name: e.target.value })}
                data-testid={`class-type-name-${idx}`}
              />
              <Input
                placeholder="Short description"
                value={row.description}
                onChange={(e) => update(idx, { description: e.target.value })}
              />
              <Button
                variant="outline"
                size="icon"
                onClick={() => setDraft((d) => d.filter((_, i) => i !== idx))}
                data-testid={`remove-class-type-${idx}`}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
          <Button variant="outline" onClick={() => setDraft((d) => [...d, { name: "", description: "" }])}>
            <Plus className="w-4 h-4 mr-2" /> Add Class Type
          </Button>
          <SaveBar saving={saving} onSave={() => onSave(draft)} />
        </CardContent>
      </Card>
    </div>
  );
}

function ClassesEditor({
  rows,
  types,
  saving,
  onSave,
}: {
  rows: ClassRow[];
  types: ClassTypeRow[];
  saving: boolean;
  onSave: (rows: ClassRow[]) => void;
}) {
  const [draft, setDraft] = useState(rows);
  // Saved entries come back sorted by date, so pick that order up. Keyed on the
  // saved text, so saving the class types doesn't reset unsaved calendar edits.
  const saved = JSON.stringify(rows);
  useEffect(() => setDraft(JSON.parse(saved)), [saved]);

  function update(idx: number, patch: Partial<ClassRow>) {
    setDraft((d) => d.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }

  return (
    <div className="space-y-3">
      <h2 className="text-xl font-serif text-secondary uppercase">Class Calendar</h2>
      <p className="text-sm text-muted-foreground">
        Each class you add shows on that day of the calendar on the site. Times are gym time (Eastern).
      </p>
      <Card className="border-none shadow-lg">
        <CardContent className="p-6 space-y-3">
          {draft.length === 0 && <p className="text-muted-foreground">No classes scheduled.</p>}
          {draft.map((row, idx) => {
            const names = types.map((t) => t.name).filter(Boolean);
            if (row.name && !names.includes(row.name)) names.push(row.name);
            return (
              <div key={idx} className="grid sm:grid-cols-[1fr_10rem_8rem_1fr_auto] gap-3 items-center">
                <Select value={row.name} onValueChange={(name) => update(idx, { name })}>
                  <SelectTrigger data-testid={`class-name-${idx}`}>
                    <SelectValue placeholder="Class" />
                  </SelectTrigger>
                  <SelectContent>
                    {names.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  type="date"
                  value={row.date}
                  onChange={(e) => update(idx, { date: e.target.value })}
                  data-testid={`class-date-${idx}`}
                />
                <Input
                  type="time"
                  value={row.time}
                  onChange={(e) => update(idx, { time: e.target.value })}
                  data-testid={`class-time-${idx}`}
                />
                <Input
                  placeholder="Instructor (optional)"
                  value={row.instructor}
                  onChange={(e) => update(idx, { instructor: e.target.value })}
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setDraft((d) => d.filter((_, i) => i !== idx))}
                  data-testid={`remove-class-${idx}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })}
          <Button
            variant="outline"
            disabled={types.length === 0}
            onClick={() => setDraft((d) => [...d, { name: types[0]?.name ?? "", date: "", time: "", instructor: "" }])}
            data-testid="add-class"
          >
            <Plus className="w-4 h-4 mr-2" /> Add Class
          </Button>
          {types.length === 0 && <p className="text-sm text-muted-foreground">Add a class type above first.</p>}
          <SaveBar saving={saving} onSave={() => onSave(draft)} />
        </CardContent>
      </Card>
    </div>
  );
}

// The plans themselves are fixed (the public site lays them out in code), so
// they can be edited here but not added or removed.
const PRICING_GROUPS = [
  { title: "Regular Memberships", ids: ["regular", "group", "sweat-hearts"] },
  { title: "Provisional Memberships", ids: ["daily-pass", "weekly-pass", "monthly-pass"] },
  { title: "Student Membership", ids: ["student"] },
];

function PricingEditor({
  tiers,
  saving,
  onSave,
}: {
  tiers: PricingTier[];
  saving: boolean;
  onSave: (tiers: PricingTier[]) => void;
}) {
  const [draft, setDraft] = useState(tiers);

  function update(id: string, patch: Partial<PricingTier>) {
    setDraft((d) => d.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Prices are in dollars before 13% HST. Paste the checkout link the Buy Membership button should open; leave it
        blank to send buyers to the general membership sales page.
      </p>
      {PRICING_GROUPS.map((group) => (
        <div key={group.title} className="space-y-4">
          <h2 className="text-xl font-serif text-secondary uppercase">{group.title}</h2>
          {group.ids.map((id) => {
            const tier = draft.find((t) => t.id === id);
            if (!tier) return null;
            return (
              <Card key={id} className="border-none shadow-lg">
                <CardContent className="p-6 space-y-3">
                  <div className="grid sm:grid-cols-[1fr_8rem] gap-3">
                    <Input
                      placeholder="Plan name"
                      value={tier.name}
                      onChange={(e) => update(id, { name: e.target.value })}
                      data-testid={`pricing-name-${id}`}
                    />
                    <Input
                      placeholder="Price"
                      inputMode="decimal"
                      value={tier.price}
                      onChange={(e) => update(id, { price: e.target.value })}
                      data-testid={`pricing-price-${id}`}
                    />
                  </div>
                  <Input
                    placeholder="Description"
                    value={tier.description}
                    onChange={(e) => update(id, { description: e.target.value })}
                  />
                  <Input
                    type="url"
                    placeholder="Buy Membership link (https://…)"
                    value={tier.link}
                    onChange={(e) => update(id, { link: e.target.value })}
                    data-testid={`pricing-link-${id}`}
                  />
                </CardContent>
              </Card>
            );
          })}
        </div>
      ))}
      <SaveBar saving={saving} onSave={() => onSave(draft)} />
    </div>
  );
}

const ROLE_OPTIONS = ["member", "admin"];

function MembersTable({
  members,
  onChangeRole,
}: {
  members: MemberRow[];
  onChangeRole: (id: string, role: string) => void;
}) {
  return (
    <Card className="border-none shadow-lg">
      <CardContent className="p-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Membership</TableHead>
              <TableHead>Sex</TableHead>
              <TableHead>Age Range</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((m) => (
              <TableRow key={m._id}>
                <TableCell>
                  {m.firstName} {m.lastName}
                </TableCell>
                <TableCell>{m.email}</TableCell>
                <TableCell className="capitalize">{m.membership}</TableCell>
                <TableCell className="capitalize">{m.sex.replace(/_/g, " ")}</TableCell>
                <TableCell>{m.ageRange ? m.ageRange.replace(/_/g, "–") : "—"}</TableCell>
                <TableCell>{new Date(m.createdAt).toLocaleDateString()}</TableCell>
                <TableCell>
                  <Select value={m.role} onValueChange={(role) => onChangeRole(m._id, role)}>
                    <SelectTrigger className="w-28 h-8" data-testid={`role-select-${m._id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_OPTIONS.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {members.length === 0 && (
          <p className="text-center text-muted-foreground py-8">No members registered yet.</p>
        )}
      </CardContent>
    </Card>
  );
}
