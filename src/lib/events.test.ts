import { describe, expect, it } from "vitest";
import {
  buildIcs,
  eventDateBadge,
  eventJsonLd,
  eventLocationLabel,
  formatEventDate,
  formatEventRange,
  isUpcoming,
  partitionEvents,
  slugify,
  validateOptionalUrl,
  type MployEvent,
} from "./events";

const makeEvent = (overrides: Partial<MployEvent> = {}): MployEvent => ({
  id: "00000000-0000-4000-8000-000000000001",
  title: "African Employability Summit 2026",
  slug: "african-employability-summit-2026",
  description: "Building Africa's future workforce.",
  start_at: "2026-11-05T08:00:00+03:00",
  end_at: "2026-11-06T17:00:00+03:00",
  venue: "The Nairobi National Polytechnic",
  city: "Nairobi",
  is_online: false,
  join_url: null,
  image_url: null,
  registration_url: "https://forms.gle/5KMudVrZ6d3DGxUu7",
  organizer: null,
  category: "Summit",
  is_published: true,
  is_featured: false,
  created_at: "2026-12-21T00:00:00Z",
  updated_at: "2026-12-21T00:00:00Z",
  ...overrides,
});

describe("slugify", () => {
  it("lowercases, hyphenates and strips punctuation", () => {
    expect(slugify("African Employability Summit 2026!")).toBe(
      "african-employability-summit-2026",
    );
    expect(slugify("  CV & Interview — Workshop  ")).toBe("cv-interview-workshop");
    expect(slugify("Café Careers")).toBe("cafe-careers");
    expect(slugify("!!!")).toBe("");
  });
});

describe("isUpcoming", () => {
  const now = new Date("2026-11-05T12:00:00+03:00");
  it("keeps a running multi-day event upcoming until it ends", () => {
    expect(isUpcoming(makeEvent(), now)).toBe(true);
    expect(isUpcoming(makeEvent(), new Date("2026-11-07T00:00:00+03:00"))).toBe(false);
  });
  it("falls back to start_at when there is no end_at", () => {
    const event = makeEvent({ end_at: null });
    expect(isUpcoming(event, new Date("2026-11-05T07:00:00+03:00"))).toBe(true);
    expect(isUpcoming(event, now)).toBe(false);
  });
  it("treats invalid dates as not upcoming", () => {
    expect(isUpcoming(makeEvent({ start_at: "nope", end_at: null }), now)).toBe(false);
  });
});

describe("partitionEvents", () => {
  it("orders featured upcoming first, upcoming asc, past desc", () => {
    const now = new Date("2026-12-21T00:00:00+03:00");
    const pastOld = makeEvent({ id: "1", slug: "past-old", start_at: "2026-01-10T08:00:00+03:00", end_at: null });
    const pastRecent = makeEvent({ id: "2", slug: "past-recent", start_at: "2026-11-05T08:00:00+03:00", end_at: null });
    const soon = makeEvent({ id: "3", slug: "soon", start_at: "2027-01-15T08:00:00+03:00", end_at: null });
    const laterFeatured = makeEvent({ id: "4", slug: "featured", start_at: "2027-03-01T08:00:00+03:00", end_at: null, is_featured: true });
    const later = makeEvent({ id: "5", slug: "later", start_at: "2027-02-01T08:00:00+03:00", end_at: null });
    const result = partitionEvents([pastOld, later, soon, pastRecent, laterFeatured], now);
    expect(result.featured.map((e) => e.slug)).toEqual(["featured"]);
    expect(result.upcoming.map((e) => e.slug)).toEqual(["soon", "later"]);
    expect(result.past.map((e) => e.slug)).toEqual(["past-recent", "past-old"]);
  });
  it("does not feature past events", () => {
    const now = new Date("2026-12-21T00:00:00+03:00");
    const result = partitionEvents([makeEvent({ is_featured: true })], now);
    expect(result.featured).toEqual([]);
    expect(result.past).toHaveLength(1);
  });
});

describe("formatting (Africa/Nairobi)", () => {
  it("formats dates in EAT regardless of the stored offset", () => {
    // 05:00 UTC = 08:00 EAT on Thu 5 Nov 2026.
    expect(formatEventDate("2026-11-05T05:00:00Z")).toContain("5 Nov 2026");
    expect(formatEventDate("2026-11-05T05:00:00Z")).toMatch(/8:00/);
    expect(formatEventDate(null)).toBe("—");
    expect(formatEventDate("invalid")).toBe("—");
  });
  it("builds ranges and badges", () => {
    expect(formatEventRange(makeEvent())).toContain("–");
    expect(formatEventRange(makeEvent({ end_at: null }))).not.toContain("–");
    expect(eventDateBadge("2026-11-05T08:00:00+03:00")).toEqual({
      day: "5",
      month: "Nov",
      year: "2026",
    });
  });
  it("labels locations", () => {
    expect(eventLocationLabel(makeEvent())).toBe("The Nairobi National Polytechnic, Nairobi");
    expect(eventLocationLabel(makeEvent({ is_online: true }))).toBe("Online");
    expect(eventLocationLabel(makeEvent({ venue: null, city: null }))).toBe(
      "Venue to be announced",
    );
  });
});

describe("buildIcs", () => {
  it("produces an RFC 5545 VEVENT with UTC times and escaped text", () => {
    const ics = buildIcs(
      makeEvent({ title: "Summit, Day 1; Opening", description: "Line one\nLine two" }),
      new Date("2026-12-21T00:00:00Z"),
    );
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART:20261105T050000Z");
    expect(ics).toContain("DTEND:20261106T140000Z");
    expect(ics).toContain("SUMMARY:Summit\\, Day 1\\; Opening");
    expect(ics).toContain("Line one\\nLine two");
    expect(ics).toContain("LOCATION:The Nairobi National Polytechnic\\, Nairobi");
    expect(ics).toContain("URL:https://www.go-mploy.com/events/african-employability-summit-2026");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("defaults DTEND to one hour after DTSTART", () => {
    const ics = buildIcs(makeEvent({ end_at: null }));
    expect(ics).toContain("DTSTART:20261105T050000Z");
    expect(ics).toContain("DTEND:20261105T060000Z");
  });
  it("folds long lines", () => {
    const ics = buildIcs(makeEvent({ description: "x".repeat(200) }));
    for (const line of ics.split("\r\n")) {
      expect(line.length).toBeLessThanOrEqual(75);
    }
  });
});

describe("eventJsonLd", () => {
  it("builds a Place event from real fields only", () => {
    const jsonLd = eventJsonLd(makeEvent());
    expect(jsonLd["@type"]).toBe("Event");
    expect(jsonLd.startDate).toBe("2026-11-05T08:00:00+03:00");
    expect(jsonLd.eventStatus).toBe("https://schema.org/EventScheduled");
    expect(jsonLd.location).toMatchObject({
      "@type": "Place",
      name: "The Nairobi National Polytechnic",
    });
    expect(jsonLd).not.toHaveProperty("organizer");
    expect(jsonLd).not.toHaveProperty("offers");
    expect(jsonLd).not.toHaveProperty("image");
  });
  it("builds a VirtualLocation for online events with organizer/image when present", () => {
    const jsonLd = eventJsonLd(
      makeEvent({
        is_online: true,
        join_url: "https://meet.example.com/abc",
        organizer: "M-Ploy",
        image_url: "https://www.go-mploy.com/poster.webp",
      }),
    );
    expect(jsonLd.location).toEqual({
      "@type": "VirtualLocation",
      url: "https://meet.example.com/abc",
    });
    expect(jsonLd.eventAttendanceMode).toBe("https://schema.org/OnlineEventAttendanceMode");
    expect(jsonLd.organizer).toEqual({ "@type": "Organization", name: "M-Ploy" });
    expect(jsonLd.image).toEqual(["https://www.go-mploy.com/poster.webp"]);
  });
});

describe("validateOptionalUrl", () => {
  it("accepts empty and http(s) URLs, rejects the rest", () => {
    expect(validateOptionalUrl("", "Join URL")).toBeNull();
    expect(validateOptionalUrl("https://forms.gle/abc", "Registration URL")).toBeNull();
    expect(validateOptionalUrl("not a url", "Join URL")).toMatch(/valid URL/);
    expect(validateOptionalUrl("javascript:alert(1)", "Join URL")).toMatch(/http/);
  });
});
