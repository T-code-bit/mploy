import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarPlus,
  CalendarX2,
  Clock,
  ExternalLink,
  MapPin,
  Share2,
  Sparkles,
  User,
  Video,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { copyEventLink, downloadEventIcs } from "@/components/events/event-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import usePageTitle from "@/hooks/usePageTitle";
import useJsonLd from "@/hooks/useJsonLd";
import { EVENT_COLUMNS, eventsDb } from "@/lib/events-db";
import {
  eventDateBadge,
  eventJsonLd,
  eventLocationLabel,
  formatEventRange,
  isUpcoming,
  type MployEvent,
} from "@/lib/events";

const EventDetail = () => {
  const { slug = "" } = useParams<{ slug: string }>();

  const {
    data: event,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["published-event", slug],
    enabled: slug.length > 0,
    queryFn: async (): Promise<MployEvent | null> => {
      const { data, error } = await eventsDb
        .from("events")
        .select(EVENT_COLUMNS)
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();
      if (error) throw error;
      return (data as MployEvent | null) ?? null;
    },
  });

  usePageTitle(event ? event.title : "Events", {
    description:
      event?.description ??
      "M-Ploy events in Kenya — summits, workshops, career fairs and webinars for job seekers and employers.",
    path: `/events/${slug}`,
  });
  useJsonLd("event-jsonld", event ? eventJsonLd(event) : null);

  const upcoming = event ? isUpcoming(event) : false;
  const badge = event ? eventDateBadge(event.start_at) : null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pb-16 pt-24">
        <div className="container mx-auto max-w-4xl px-4">
          <Button asChild variant="ghost" size="sm" className="mb-6 rounded-xl">
            <Link to="/events">
              <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" /> All events
            </Link>
          </Button>

          {isLoading ? (
            <div role="status" aria-label="Loading event" className="space-y-4">
              <Skeleton className="h-64 rounded-3xl" aria-hidden="true" />
              <Skeleton className="h-10 w-2/3" aria-hidden="true" />
              <Skeleton className="h-24 w-full" aria-hidden="true" />
            </div>
          ) : isError ? (
            <Card className="border-destructive/30 p-10 text-center" role="alert">
              <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-destructive" aria-hidden="true" />
              <h1 className="font-display text-xl font-semibold">This event couldn&apos;t load</h1>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Something went wrong while loading. Check your connection and try again.
              </p>
              <Button
                variant="outline"
                className="mt-5 rounded-xl"
                disabled={isFetching}
                onClick={() => void refetch()}
              >
                {isFetching ? "Retrying…" : "Try again"}
              </Button>
            </Card>
          ) : !event ? (
            <Card className="p-10 text-center">
              <CalendarX2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden="true" />
              <h1 className="font-display text-xl font-semibold">Event not found</h1>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                This event doesn&apos;t exist or is no longer published. Browse
                the events page for what&apos;s coming up.
              </p>
              <Button asChild className="mt-5 rounded-xl bg-gradient-primary text-primary-foreground">
                <Link to="/events">Browse events</Link>
              </Button>
            </Card>
          ) : (
            <article>
              <div className="relative overflow-hidden rounded-3xl">
                {event.image_url ? (
                  <img src={event.image_url} alt="" className="h-64 w-full object-cover sm:h-80" />
                ) : (
                  <div className="flex h-64 w-full items-center justify-center bg-gradient-primary sm:h-80">
                    {badge && (
                      <div className="text-center text-primary-foreground">
                        <p className="font-display text-7xl font-bold leading-none">{badge.day}</p>
                        <p className="mt-2 text-base font-semibold uppercase tracking-widest">
                          {badge.month} {badge.year}
                        </p>
                      </div>
                    )}
                  </div>
                )}
                <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
                  {event.category && <Badge>{event.category}</Badge>}
                  {event.is_featured && upcoming && (
                    <Badge variant="secondary">
                      <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" /> Featured
                    </Badge>
                  )}
                  {!upcoming && <Badge variant="outline" className="bg-background/80">Past event</Badge>}
                </div>
              </div>

              <h1 className="mt-8 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                {event.title}
              </h1>

              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl border border-border p-4">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">When</dt>
                    <dd className="mt-0.5 font-medium">{formatEventRange(event)}</dd>
                    <dd className="text-sm text-muted-foreground">East Africa Time (Nairobi)</dd>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl border border-border p-4">
                  {event.is_online ? (
                    <Video className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  ) : (
                    <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  )}
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Where</dt>
                    <dd className="mt-0.5 font-medium">{eventLocationLabel(event)}</dd>
                    {event.is_online && event.join_url && upcoming && (
                      <dd className="text-sm">
                        <a
                          href={event.join_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary underline underline-offset-2"
                        >
                          Join link
                        </a>
                      </dd>
                    )}
                  </div>
                </div>
                {event.organizer && (
                  <div className="flex items-start gap-3 rounded-2xl border border-border p-4">
                    <User className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Organizer</dt>
                      <dd className="mt-0.5 font-medium">{event.organizer}</dd>
                    </div>
                  </div>
                )}
              </dl>

              {event.description && (
                <div className="mt-8 whitespace-pre-line leading-relaxed text-foreground/90">
                  {event.description}
                </div>
              )}

              <div className="mt-10 flex flex-wrap gap-2">
                {upcoming && event.registration_url && (
                  <Button asChild className="rounded-xl bg-gradient-primary text-primary-foreground">
                    <a href={event.registration_url} target="_blank" rel="noopener noreferrer">
                      Register now <ExternalLink className="ml-1.5 h-4 w-4" aria-hidden="true" />
                    </a>
                  </Button>
                )}
                {upcoming && (
                  <Button type="button" variant="outline" className="rounded-xl" onClick={() => downloadEventIcs(event)}>
                    <CalendarPlus className="mr-1.5 h-4 w-4" aria-hidden="true" /> Add to calendar
                  </Button>
                )}
                <Button type="button" variant="outline" className="rounded-xl" onClick={() => void copyEventLink(event)}>
                  <Share2 className="mr-1.5 h-4 w-4" aria-hidden="true" /> Copy link
                </Button>
              </div>
              {!upcoming && (
                <p className="mt-6 text-sm text-muted-foreground">
                  This event has already taken place.{" "}
                  <Link to="/events" className="font-medium text-primary underline underline-offset-2">
                    See upcoming events
                  </Link>{" "}
                  or subscribe below to hear about the next one.
                </p>
              )}
            </article>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default EventDetail;
