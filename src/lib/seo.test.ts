import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isPrivateRoute, robotsMetaForRoute } from "./seo";

const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

const PRIVATE = [
  "/admin", "/dashboard", "/employer", "/profile", "/auth",
  "/reset-password", "/cv-builder", "/checkout", "/settings",
  "/seller/dashboard", "/app/settings", "/app/more",
  "/app/notifications", "/verify/ABC123", "/kids/parent",
  "/kids/learn/abc", "/kids/quiz/abc",
  "/academy/cv-writing-masterclass/lesson-1",
];
const PUBLIC = [
  "/", "/jobs", "/academy", "/academy/cv-writing-masterclass",
  "/kids", "/shop", "/events", "/events/some-event", "/sponsors",
  "/seller/register", "/sell", "/download", "/app", "/about",
  "/reviews", "/employers", "/counties", "/family", "/success",
  "/mock-interview", "/privacy", "/terms", "/cookies",
];

describe("seo indexing rules", () => {
  it("marks private/app/gated routes noindex", () => {
    for (const p of PRIVATE) {
      expect(isPrivateRoute(p), p).toBe(true);
      expect(robotsMetaForRoute(p)).toContain("noindex");
    }
  });

  it("keeps public pages indexable", () => {
    for (const p of PUBLIC) {
      expect(isPrivateRoute(p), p).toBe(false);
      expect(robotsMetaForRoute(p)).toContain("index, follow");
    }
  });

  it("sitemap lists only canonical public URLs (no private, no query)", () => {
    const sitemap = read("public/sitemap.xml");
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThanOrEqual(28);
    for (const loc of locs) {
      const url = new URL(loc);
      expect(url.origin).toBe("https://www.go-mploy.com");
      expect(url.search, loc).toBe("");
      expect(isPrivateRoute(url.pathname), loc).toBe(false);
    }
    for (const p of ["/employers", "/counties", "/family", "/success", "/mock-interview", "/sell"]) {
      expect(locs).toContain(`https://www.go-mploy.com${p}`);
    }
  });

  it("robots.txt does not block crawlers from seeing noindex, but blocks the literal search template", () => {
    const robots = read("public/robots.txt");
    for (const p of ["/admin", "/dashboard", "/cv-builder", "/profile", "/auth"]) {
      expect(robots).not.toMatch(new RegExp(`^Disallow: ${p.replace("/", "\\/")}\\s*$`, "m"));
    }
    expect(robots).toContain("Disallow: /*?q={");
    expect(robots).toContain("Sitemap: https://www.go-mploy.com/sitemap.xml");
  });

  it("vercel.json sends X-Robots-Tag noindex for private routes", () => {
    const vercel = JSON.parse(read("vercel.json"));
    const noindexSources = vercel.headers
      .filter((h: any) => h.headers.some((x: any) => x.key === "X-Robots-Tag" && x.value.includes("noindex")))
      .map((h: any) => h.source);
    for (const s of ["/admin", "/dashboard", "/cv-builder", "/profile", "/auth"]) {
      expect(noindexSources.some((src: string) => src.includes(s.slice(1))), s).toBe(true);
    }
    // Public catch-all must not carry noindex.
    const catchAll = vercel.headers.find((h: any) => h.source === "/(.*)");
    expect(catchAll.headers.some((x: any) => x.key === "X-Robots-Tag")).toBe(false);
  });

  it("index.html has no crawlable SearchAction template", () => {
    const html = read("index.html");
    expect(html).not.toContain("search_term_string");
    expect(html).not.toContain("SearchAction");
  });

  it("jobs page canonicalises query variants to /jobs", () => {
    expect(read("src/pages/Jobs.tsx")).toContain('path: "/jobs"');
  });
});
