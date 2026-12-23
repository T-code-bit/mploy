#!/usr/bin/env node
/**
 * Regenerates public/sitemap.xml from the public route list below.
 *
 * Usage:
 *   node scripts/generate-sitemap.mjs              # lastmod = today (Africa/Nairobi)
 *   node scripts/generate-sitemap.mjs 2026-12-21   # lastmod = given date
 *
 * Keep ROUTES in sync with the public routes in src/App.tsx whenever a
 * public page is added or removed — that is what keeps Google visibility
 * current. Protected routes (dashboard, employer, admin, profile,
 * cv-builder, seller/dashboard, auth, kids parent/learn/quiz) are
 * deliberately excluded; they carry X-Robots-Tag/meta noindex instead
 * (robots.txt must not block crawlers from seeing that noindex).
 *
 * Dynamic pages (e.g. /events/:slug) are NOT listed individually: the
 * static sitemap lists /events, and detail pages are discoverable via
 * internal links from /events plus their schema.org Event JSON-LD.
 * Future improvement: generate event URLs at build time from Supabase.
 *
 * Academy course pages are the exception: the catalogue is static
 * (src/lib/academy.ts), so each /academy/:courseId slug is listed below.
 * Keep ACADEMY_COURSE_SLUGS in sync with ACADEMY_COURSES — a unit test
 * (src/lib/academy.test.ts) fails if they drift. Lesson pages are not
 * listed: full lesson content is plan-gated.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE_ORIGIN = "https://www.go-mploy.com";

/** Academy course slugs — mirror ACADEMY_COURSES in src/lib/academy.ts. */
const ACADEMY_COURSE_SLUGS = [
  "cv-writing-masterclass",
  "interview-preparation",
  "workplace-communication",
  "professional-etiquette",
  "personal-branding",
  "job-search-strategies",
  "freelancing-and-remote-work",
  "digital-literacy-essentials",
];

/** Public routes only — mirror src/App.tsx. */
const ROUTES = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/jobs", changefreq: "daily", priority: "0.9" },
  { path: "/academy", changefreq: "weekly", priority: "0.8" },
  ...ACADEMY_COURSE_SLUGS.map((slug) => ({
    path: `/academy/${slug}`,
    changefreq: "monthly",
    priority: "0.7",
  })),
  { path: "/kids", changefreq: "weekly", priority: "0.8" },
  { path: "/shop", changefreq: "daily", priority: "0.7" },
  { path: "/events", changefreq: "weekly", priority: "0.8" },
  { path: "/sponsors", changefreq: "monthly", priority: "0.7" },
  { path: "/seller/register", changefreq: "monthly", priority: "0.6" },
  { path: "/sell", changefreq: "monthly", priority: "0.6" },
  { path: "/employers", changefreq: "weekly", priority: "0.7" },
  { path: "/counties", changefreq: "weekly", priority: "0.7" },
  { path: "/family", changefreq: "monthly", priority: "0.5" },
  { path: "/success", changefreq: "weekly", priority: "0.6" },
  { path: "/mock-interview", changefreq: "weekly", priority: "0.7" },
  { path: "/download", changefreq: "monthly", priority: "0.8" },
  { path: "/about", changefreq: "monthly", priority: "0.7" },
  { path: "/reviews", changefreq: "weekly", priority: "0.6" },
  { path: "/privacy", changefreq: "yearly", priority: "0.3" },
  { path: "/terms", changefreq: "yearly", priority: "0.3" },
  { path: "/cookies", changefreq: "yearly", priority: "0.3" },
];

const arg = process.argv[2];
const lastmod =
  arg ??
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) {
  console.error(`Invalid lastmod date: ${lastmod} (expected YYYY-MM-DD)`);
  process.exit(1);
}

const urls = ROUTES.map(
  ({ path, changefreq, priority }) =>
    `  <url><loc>${SITE_ORIGIN}${path}</loc><lastmod>${lastmod}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`,
).join("\n");

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

const outPath = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sitemap.xml");
writeFileSync(outPath, xml);
console.log(`Wrote ${ROUTES.length} URLs to public/sitemap.xml (lastmod ${lastmod})`);
