import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmActionButton,
  EmptyState,
  ErrorState,
  LoadingState,
  PaginationControls,
  SearchInput,
} from "@/components/admin/AdminStates";
import {
  ADMIN_LIST_LIMIT,
  ADMIN_STALE_TIME_MS,
  errorMessage,
  filterBySearch,
  paginate,
} from "@/lib/admin";
import { EVENT_COLUMNS, eventsDb } from "@/lib/events-db";
import {
  EVENT_CATEGORIES,
  formatEventRange,
  isUpcoming,
  slugify,
  validateOptionalUrl,
  type MployEvent,
} from "@/lib/events";

/**
 * Admin Events tab: list (incl. drafts), create, edit and delete events
 * for the public /events page. Writes go through RLS — only admins can
 * mutate `public.events` (20261221210000_events.sql).
 */

interface EventFormState {
  title: string;
  slug: string;
  description: string;
  start_at: string; // datetime-local, interpreted as Africa/Nairobi
  end_at: string;
  venue: string;
  city: string;
  is_online: boolean;
  join_url: string;
  image_url: string;
  registration_url: string;
  organizer: string;
  category: string;
  is_published: boolean;
  is_featured: boolean;
}

const EMPTY_FORM: EventFormState = {
  title: "",
  slug: "",
  description: "",
  start_at: "",
  end_at: "",
  venue: "",
  city: "",
  is_online: false,
  join_url: "",
  image_url: "",
  registration_url: "",
  organizer: "",
  category: "",
  is_published: false,
  is_featured: false,
};

/** ISO instant -> "YYYY-MM-DDTHH:mm" wall time in Africa/Nairobi. */
const toNairobiInput = (iso: string | null): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
};

/** Nairobi wall time (EAT is UTC+3 year-round) -> ISO instant. */
const fromNairobiInput = (value: string): string =>
  value ? new Date(`${value}:00+03:00`).toISOString() : "";

const formFromEvent = (event: MployEvent): EventFormState => ({
  title: event.title,
  slug: event.slug,
  description: event.description ?? "",
  start_at: toNairobiInput(event.start_at),
  end_at: toNairobiInput(event.end_at),
  venue: event.venue ?? "",
  city: event.city ?? "",
  is_online: event.is_online,
  join_url: event.join_url ?? "",
  image_url: event.image_url ?? "",
  registration_url: event.registration_url ?? "",
  organizer: event.organizer ?? "",
  category: event.category ?? "",
  is_published: event.is_published,
  is_featured: event.is_featured,
});

const validateForm = (form: EventFormState): string | null => {
  if (form.title.trim().length < 2) return "Title is required (at least 2 characters).";
  if (!slugify(form.slug)) return "Slug is required — use lowercase letters, numbers and hyphens.";
  if (slugify(form.slug) !== form.slug.trim()) {
    return "Slug may only contain lowercase letters, numbers and single hyphens.";
  }
  if (!form.start_at) return "Start date and time are required.";
  if (form.end_at && form.end_at < form.start_at) {
    return "End must be on or after the start.";
  }
  return (
    validateOptionalUrl(form.join_url, "Join URL") ??
    validateOptionalUrl(form.image_url, "Image URL") ??
    validateOptionalUrl(form.registration_url, "Registration URL")
  );
};

const AdminEvents = () => {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MployEvent | null>(null);
  const [form, setForm] = useState<EventFormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const eventsQuery = useQuery({
    queryKey: ["admin-events"],
    staleTime: ADMIN_STALE_TIME_MS,
    queryFn: async (): Promise<MployEvent[]> => {
      const { data, error } = await eventsDb
        .from("events")
        .select(EVENT_COLUMNS)
        .order("start_at", { ascending: false })
        .limit(ADMIN_LIST_LIMIT);
      if (error) throw error;
      return (data ?? []) as MployEvent[];
    },
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["admin-events"] });
    void qc.invalidateQueries({ queryKey: ["published-events"] });
    void qc.invalidateQueries({ queryKey: ["published-event"] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim(),
        description: form.description.trim() || null,
        start_at: fromNairobiInput(form.start_at),
        end_at: form.end_at ? fromNairobiInput(form.end_at) : null,
        venue: form.is_online ? null : form.venue.trim() || null,
        city: form.is_online ? null : form.city.trim() || null,
        is_online: form.is_online,
        join_url: form.is_online ? form.join_url.trim() || null : null,
        image_url: form.image_url.trim() || null,
        registration_url: form.registration_url.trim() || null,
        organizer: form.organizer.trim() || null,
        category: form.category.trim() || null,
        is_published: form.is_published,
        is_featured: form.is_featured,
      };
      const { error } = editing
        ? await eventsDb.from("events").update(payload).eq("id", editing.id)
        : await eventsDb.from("events").insert(payload);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(editing ? "Event updated." : "Event created.");
      setDialogOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (error: unknown) => {
      const message = errorMessage(error, "Couldn't save the event. Try again.");
      setFormError(
        message.includes("events_slug_key") || message.toLowerCase().includes("duplicate")
          ? "That slug is already used by another event — pick a different one."
          : message,
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (event: MployEvent) => {
      const { error } = await eventsDb.from("events").delete().eq("id", event.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Event deleted.");
      invalidate();
    },
    onError: (error: unknown) => {
      toast.error(errorMessage(error, "Couldn't delete the event. Try again."));
    },
  });

  const filtered = useMemo(
    () =>
      filterBySearch(eventsQuery.data ?? [], query, [
        "title",
        "slug",
        "category",
        "venue",
        "city",
        "organizer",
      ]),
    [eventsQuery.data, query],
  );
  const paged = useMemo(() => paginate(filtered, page), [filtered, page]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setSlugTouched(false);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (event: MployEvent) => {
    setEditing(event);
    setForm(formFromEvent(event));
    setSlugTouched(true);
    setFormError(null);
    setDialogOpen(true);
  };

  const update = <K extends keyof EventFormState>(key: K, value: EventFormState[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
  };

  const handleSave = () => {
    const validationError = validateForm(form);
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  };

  const textField = (
    id: keyof EventFormState,
    label: string,
    options: { placeholder?: string; type?: string; list?: string } = {},
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`event-${id}`}>{label}</Label>
      <Input
        id={`event-${id}`}
        type={options.type ?? "text"}
        list={options.list}
        placeholder={options.placeholder}
        value={String(form[id])}
        onChange={(e) => {
          if (id === "slug") setSlugTouched(true);
          update(id, e.target.value as EventFormState[typeof id]);
        }}
      />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          id="admin-events-search"
          label="Search events"
          value={query}
          onChange={(value) => {
            setQuery(value);
            setPage(1);
          }}
          placeholder="Search title, venue, city…"
        />
        <Button type="button" className="gap-2 rounded-xl" onClick={openCreate}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New event
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Published events appear on the public{" "}
        <Link to="/events" className="font-medium text-primary underline underline-offset-2">
          /events
        </Link>{" "}
        page. Drafts are visible only here.
      </p>

      {eventsQuery.isLoading ? (
        <LoadingState label="Loading events…" />
      ) : eventsQuery.isError ? (
        <ErrorState
          title="Events aren't available yet"
          message={`${errorMessage(eventsQuery.error, "Events failed to load.")} This usually means the events migration (20261221210000_events.sql) hasn't been applied to this database yet.`}
          retrying={eventsQuery.isFetching}
          onRetry={() => void eventsQuery.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={query ? "No events match your search." : "No events yet."}
          hint={
            query
              ? "Try a different search term."
              : "Create the first event — it stays a draft until you publish it."
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {paged.items.map((event) => {
              const deleting =
                deleteMutation.isPending && deleteMutation.variables?.id === event.id;
              return (
                <Card key={event.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{event.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatEventRange(event)} ·{" "}
                        {event.is_online
                          ? "Online"
                          : [event.venue, event.city].filter(Boolean).join(", ") || "Venue TBC"}
                      </p>
                      <p className="text-xs text-muted-foreground">/events/{event.slug}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={event.is_published ? "default" : "secondary"}>
                        {event.is_published ? "Published" : "Draft"}
                      </Badge>
                      <Badge variant="outline">{isUpcoming(event) ? "Upcoming" : "Past"}</Badge>
                      {event.is_featured && <Badge variant="secondary">Featured</Badge>}
                      {event.category && <Badge variant="outline">{event.category}</Badge>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" className="gap-1.5" onClick={() => openEdit(event)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                    </Button>
                    {event.is_published && (
                      <Button asChild size="sm" variant="ghost" className="gap-1.5">
                        <Link to={`/events/${event.slug}`} target="_blank" rel="noopener noreferrer">
                          View <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    )}
                    <ConfirmActionButton
                      title="Delete this event?"
                      description={`"${event.title}" will be permanently removed from the events page. This can't be undone.`}
                      confirmLabel="Delete event"
                      destructive
                      pending={deleting}
                      onConfirm={async () => {
                        await deleteMutation.mutateAsync(event);
                      }}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" /> Delete
                    </ConfirmActionButton>
                  </div>
                </Card>
              );
            })}
          </div>
          <PaginationControls
            page={paged.page}
            totalPages={paged.totalPages}
            total={paged.total}
            start={paged.start}
            end={paged.end}
            onPageChange={setPage}
            label="Events pagination"
          />
        </>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (saveMutation.isPending) return;
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit event" : "New event"}</DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">{textField("title", "Title *", { placeholder: "African Employability Summit 2027" })}</div>
            <div className="sm:col-span-2">
              {textField("slug", "Slug * (public URL)", { placeholder: "african-employability-summit-2027" })}
              <p className="mt-1 text-xs text-muted-foreground">
                Auto-generated from the title; edit it if you need a different URL.
              </p>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="event-description">Description</Label>
              <Textarea
                id="event-description"
                rows={4}
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="What is this event about, who should attend, what will they get?"
              />
            </div>
            {textField("start_at", "Starts * (EAT)", { type: "datetime-local" })}
            {textField("end_at", "Ends (EAT)", { type: "datetime-local" })}

            <div className="flex items-center justify-between rounded-xl border border-border p-3 sm:col-span-2">
              <div>
                <Label htmlFor="event-is-online">Online event</Label>
                <p className="text-xs text-muted-foreground">
                  Virtual location instead of a physical venue.
                </p>
              </div>
              <Switch
                id="event-is-online"
                checked={form.is_online}
                onCheckedChange={(checked) => update("is_online", checked)}
              />
            </div>
            {form.is_online ? (
              <div className="sm:col-span-2">
                {textField("join_url", "Join URL", { placeholder: "https://meet.example.com/…" })}
              </div>
            ) : (
              <>
                {textField("venue", "Venue", { placeholder: "The Nairobi National Polytechnic" })}
                {textField("city", "City", { placeholder: "Nairobi" })}
              </>
            )}

            {textField("category", "Category", { placeholder: "Summit", list: "event-categories" })}
            <datalist id="event-categories">
              {EVENT_CATEGORIES.map((value) => (
                <option key={value} value={value} />
              ))}
            </datalist>
            {textField("organizer", "Organizer", { placeholder: "M-Ploy" })}
            <div className="sm:col-span-2">
              {textField("registration_url", "Registration URL", { placeholder: "https://forms.gle/…" })}
            </div>
            <div className="sm:col-span-2">
              {textField("image_url", "Image URL", { placeholder: "https://…/poster.webp" })}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border p-3">
              <div>
                <Label htmlFor="event-is-published">Published</Label>
                <p className="text-xs text-muted-foreground">Visible on /events.</p>
              </div>
              <Switch
                id="event-is-published"
                checked={form.is_published}
                onCheckedChange={(checked) => update("is_published", checked)}
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border p-3">
              <div>
                <Label htmlFor="event-is-featured">Featured</Label>
                <p className="text-xs text-muted-foreground">Pinned first while upcoming.</p>
              </div>
              <Switch
                id="event-is-featured"
                checked={form.is_featured}
                onCheckedChange={(checked) => update("is_featured", checked)}
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {formError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saveMutation.isPending}
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" disabled={saveMutation.isPending} onClick={handleSave}>
              {saveMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              {editing ? "Save changes" : "Create event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminEvents;
