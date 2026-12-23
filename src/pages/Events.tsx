import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, Mail, Search } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import EventCard from "@/components/events/EventCard";
import SponsoredSlots from "@/components/SponsoredSlots";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import usePageTitle from "@/hooks/usePageTitle";
import useJsonLd from "@/hooks/useJsonLd";
import { EVENT_COLUMNS, eventsDb } from "@/lib/events-db";
import { eventJsonLd, partitionEvents, type MployEvent } from "@/lib/events";

const Events = () => {
  usePageTitle("Events", {
    description:
      "Upcoming M-Ploy events in Kenya — summits, workshops, career fairs and webinars for job seekers and employers. See what's on and register.",
    path: "/events",
  });
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("any");

  const {
    data: events = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["published-events"],
    queryFn: async (): Promise<MployEvent[]> => {
      const { data, error } = await eventsDb
        .from("events")
        .select(EVENT_COLUMNS)
        .eq("is_published", true)
        .order("start_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as MployEvent[];
    },
  });

  const categories = useMemo(
    () =>
      [...new Set(events.map((event) => event.category?.trim()).filter(Boolean))].sort() as string[],
    [events],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return events.filter((event) => {
      if (category !== "any" && event.category !== category) return false;
      if (!needle) return true;
      const haystack = [event.title, event.description, event.venue, event.city, event.category, event.organizer]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [events, query, category]);

  const { featured, upcoming, past } = useMemo(
    () => partitionEvents(filtered),
    [filtered],
  );
  const upcomingAll = useMemo(() => {
    const parts = partitionEvents(events);
    return [...parts.featured, ...parts.upcoming];
  }, [events]);

  // Structured data for upcoming events only — Google ignores past ones.
  useJsonLd(
    "events-jsonld",
    upcomingAll.length > 0 ? upcomingAll.map((event) => eventJsonLd(event)) : null,
  );

  const hasFilters = query.trim() !== "" || category !== "any";
  const clearFilters = () => {
    setQuery("");
    setCategory("any");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pb-16 pt-8">
        <div className="container mx-auto px-4">
          {/* Hero */}
          <div className="mb-10 overflow-hidden rounded-3xl bg-gradient-primary px-6 py-12 text-primary-foreground sm:px-10">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest opacity-90">
              <CalendarDays className="h-4 w-4" aria-hidden="true" /> M-Ploy Events
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">
              Events that move careers forward
            </h1>
            <p className="mt-3 max-w-2xl text-primary-foreground/90">
              Summits, workshops, career fairs and webinars for Kenyan job
              seekers and employers. See what&apos;s coming up, register in
              one tap, and add it to your calendar.
            </p>
          </div>

          <div className="mb-10"><SponsoredSlots placement="events" /></div>
          {/* Search + category filter */}
          <Card className="mb-10 grid gap-4 p-4 sm:grid-cols-[1fr_220px]">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events, venues or cities…"
                aria-label="Search events"
                className="pl-9"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger aria-label="Event category">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">All categories</SelectItem>
                {categories.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Card>

          {isLoading ? (
            <div
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              role="status"
              aria-label="Loading events"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-96 rounded-xl" aria-hidden="true" />
              ))}
            </div>
          ) : isError ? (
            <Card className="border-destructive/30 p-10 text-center" role="alert">
              <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-destructive" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold">Events couldn&apos;t load</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Something went wrong while loading events — this is not the
                same as there being none. Check your connection and try again.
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
          ) : (
            <>
              {/* Featured + upcoming */}
              {featured.length + upcoming.length > 0 ? (
                <section aria-labelledby="upcoming-events-heading" className="mb-14">
                  <h2 id="upcoming-events-heading" className="mb-5 font-display text-2xl font-bold">
                    Upcoming events
                  </h2>
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {[...featured, ...upcoming].map((event) => (
                      <EventCard key={event.id} event={event} />
                    ))}
                  </div>
                </section>
              ) : (
                <Card className="mb-14 p-10 text-center">
                  <CalendarDays className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden="true" />
                  <h2 className="font-display text-xl font-semibold">
                    {hasFilters
                      ? "No upcoming events match your search"
                      : "No upcoming events announced yet"}
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                    {hasFilters
                      ? "Try a different search or category — or clear the filters to see everything."
                      : "We're planning the next summits, workshops and career fairs. Join M-Ploy or subscribe to the newsletter and you'll be the first to hear when registration opens."}
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {hasFilters ? (
                      <Button variant="outline" className="rounded-xl" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    ) : (
                      <>
                        <Button asChild className="rounded-xl bg-gradient-primary text-primary-foreground">
                          <Link to="/auth">Join M-Ploy</Link>
                        </Button>
                        <Button asChild variant="outline" className="rounded-xl">
                          <a href="#newsletter">
                            <Mail className="mr-2 h-4 w-4" aria-hidden="true" /> Get event updates
                          </a>
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              )}

              {/* Past */}
              {past.length > 0 && (
                <section aria-labelledby="past-events-heading">
                  <h2 id="past-events-heading" className="mb-5 font-display text-2xl font-bold">
                    Past events
                  </h2>
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {past.map((event) => (
                      <EventCard key={event.id} event={event} />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Events;
