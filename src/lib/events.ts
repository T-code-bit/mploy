/**
 * Pure helpers for the public Events page (`/events`, `/events/:slug`)
 * and the admin Events tab. Side-effect free and unit-tested in
 * `events.test.ts`: upcoming/past partitioning, slugifying, Nairobi-time
 * date formatting, RFC 5545 iCalendar generation and schema.org Event
 * JSON-LD.
 */

export interface MployEvent {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  start_at: string;
  end_at: string | null;
  venue: string | null;
  city: string | null;
  is_online: boolean;
  join_url: string | null;
  image_url: string | null;
  registration_url: string | null;
  organizer: string | null;
  category: string | null;
  is_published: boolean;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
}

export const EVENT_CATEGORIES = [
  "Summit",
  "Workshop",
  "Webinar",
  "Career Fair",
  "Training",
  "Networking",
  "Other",
] as const;

const SITE_ORIGIN = "https://www.go-mploy.com";
const EVENT_LOCALE = "en-KE";
const EVENT_TIME_ZONE = "Africa/Nairobi";

const toValidDate = (value: string | number | Date | null | undefined): Date | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** "African Employability Summit 2026!" -> "african-employability-summit-2026". */
export const slugify = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "");

/**
 * An event is upcoming until it ends (or, with no end time, until it
 * starts), so a multi-day event stays "upcoming" while it is running.
 */
export const isUpcoming = (
  event: Pick<MployEvent, "start_at" | "end_at">,
  now: Date = new Date(),
): boolean => {
  const end = toValidDate(event.end_at) ?? toValidDate(event.start_at);
  if (!end) return false;
  return end.getTime() >= now.getTime();
};

export interface PartitionedEvents {
  /** Featured upcoming events, soonest first. */
  featured: MployEvent[];
  /** Remaining upcoming events, soonest first. */
  upcoming: MployEvent[];
  /** Past events, most recent first. */
  past: MployEvent[];
}

export const partitionEvents = (
  events: readonly MployEvent[],
  now: Date = new Date(),
): PartitionedEvents => {
  const byStartAsc = (a: MployEvent, b: MployEvent) =>
    (toValidDate(a.start_at)?.getTime() ?? 0) - (toValidDate(b.start_at)?.getTime() ?? 0);
  const upcomingAll = events.filter((event) => isUpcoming(event, now)).sort(byStartAsc);
  return {
    featured: upcomingAll.filter((event) => event.is_featured),
    upcoming: upcomingAll.filter((event) => !event.is_featured),
    past: events
      .filter((event) => !isUpcoming(event, now))
      .sort((a, b) => byStartAsc(b, a)),
  };
};

/** e.g. "Thu, 5 Nov 2026 · 8:00 am" in Africa/Nairobi; "—" when invalid. */
export const formatEventDate = (value: string | null | undefined): string => {
  const date = toValidDate(value);
  if (!date) return "—";
  const day = new Intl.DateTimeFormat(EVENT_LOCALE, {
    timeZone: EVENT_TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat(EVENT_LOCALE, {
    timeZone: EVENT_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${day} · ${time}`;
};

/** Start (and end, when different) as one line, Nairobi time. */
export const formatEventRange = (
  event: Pick<MployEvent, "start_at" | "end_at">,
): string => {
  const start = formatEventDate(event.start_at);
  if (!event.end_at || event.end_at === event.start_at) return start;
  return `${start} – ${formatEventDate(event.end_at)}`;
};

/** Short date-badge parts in Nairobi time, e.g. { day: "5", month: "Nov" }. */
export const eventDateBadge = (
  value: string | null | undefined,
): { day: string; month: string; year: string } => {
  const date = toValidDate(value);
  if (!date) return { day: "—", month: "", year: "" };
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(EVENT_LOCALE, { timeZone: EVENT_TIME_ZONE, ...options }).format(date);
  return {
    day: part({ day: "numeric" }),
    month: part({ month: "short" }),
    year: part({ year: "numeric" }),
  };
};

/** "The Nairobi National Polytechnic, Nairobi" / "Online" / "Venue TBC". */
export const eventLocationLabel = (
  event: Pick<MployEvent, "is_online" | "venue" | "city">,
): string => {
  if (event.is_online) return "Online";
  const parts = [event.venue?.trim(), event.city?.trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Venue to be announced";
};

/* ------------------------------------------------------------- iCalendar */

const escapeIcsText = (value: string): string =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");

const icsTimestamp = (date: Date): string =>
  date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** Fold long content lines at 75 octets per RFC 5545 §3.1 (ASCII-safe cut). */
const foldIcsLine = (line: string): string => {
  if (line.length <= 75) return line;
  const chunks: string[] = [];
  let rest = line;
  chunks.push(rest.slice(0, 75));
  rest = rest.slice(75);
  while (rest.length > 74) {
    chunks.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  if (rest) chunks.push(` ${rest}`);
  return chunks.join("\r\n");
};

/**
 * RFC 5545 VEVENT for "Add to calendar" downloads. DTEND falls back to
 * one hour after DTSTART when the event has no end time.
 */
export const buildIcs = (event: MployEvent, now: Date = new Date()): string => {
  const start = toValidDate(event.start_at) ?? now;
  const end = toValidDate(event.end_at) ?? new Date(start.getTime() + 60 * 60 * 1000);
  const url = `${SITE_ORIGIN}/events/${event.slug}`;
  const descriptionParts = [
    event.description?.trim(),
    event.registration_url ? `Register: ${event.registration_url}` : null,
    event.is_online && event.join_url ? `Join: ${event.join_url}` : null,
    url,
  ].filter((part): part is string => Boolean(part));
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//M-Ploy//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.id || event.slug}@go-mploy.com`,
    `DTSTAMP:${icsTimestamp(now)}`,
    `DTSTART:${icsTimestamp(start)}`,
    `DTEND:${icsTimestamp(end)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join("\n"))}`,
    `LOCATION:${escapeIcsText(eventLocationLabel(event))}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
};

/* --------------------------------------------------------------- JSON-LD */

export type EventJsonLd = Record<string, unknown>;

/**
 * schema.org/Event built only from fields the event actually has.
 * We never invent offers, prices or performers. (`now` is accepted for
 * symmetry with isUpcoming; schema.org has no "completed" eventStatus,
 * so scheduled events keep EventScheduled even after they run.)
 */
export const eventJsonLd = (event: MployEvent, _now: Date = new Date()): EventJsonLd => {
  void _now;
  const url = `${SITE_ORIGIN}/events/${event.slug}`;
  const location = event.is_online
    ? {
        "@type": "VirtualLocation",
        ...(event.join_url ? { url: event.join_url } : { url }),
      }
    : {
        "@type": "Place",
        ...(event.venue ? { name: event.venue } : {}),
        ...(event.city
          ? { address: { "@type": "PostalAddress", addressLocality: event.city, addressCountry: "KE" } }
          : {}),
      };
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.title,
    startDate: event.start_at,
    ...(event.end_at ? { endDate: event.end_at } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: event.is_online
      ? "https://schema.org/OnlineEventAttendanceMode"
      : "https://schema.org/OfflineEventAttendanceMode",
    location,
    url,
    ...(event.description ? { description: event.description } : {}),
    ...(event.image_url ? { image: [event.image_url] } : {}),
    ...(event.organizer
      ? { organizer: { "@type": "Organization", name: event.organizer } }
      : {}),
  };
};

/** Validate an optional URL field; returns an error message or null. */
export const validateOptionalUrl = (value: string, label: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return `${label} must start with http:// or https://`;
    }
    return null;
  } catch {
    return `${label} must be a valid URL`;
  }
};
