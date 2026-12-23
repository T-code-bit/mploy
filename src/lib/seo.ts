/**
 * Indexing rules (single source of truth, mirrored in vercel.json
 * X-Robots-Tag headers and public/robots.txt — see seo.test.ts).
 *
 * Private/app routes must stay crawlable so crawlers can SEE the
 * noindex directive; a robots.txt Disallow would block that and keep
 * already-indexed URLs (e.g. /admin) in Google's index as URL-only
 * results. So: no Disallow for these paths, noindex via HTTP header
 * (server-level, no JS needed) plus the client meta tag below.
 */
export const PRIVATE_ROUTE_PREFIXES = [
  "/admin",
  "/dashboard",
  "/employer",
  "/profile",
  "/auth",
  "/reset-password",
  "/cv-builder",
  "/checkout",
  "/settings",
  "/seller/dashboard",
  "/app/settings",
  "/app/more",
  "/app/notifications",
  "/verify",
  "/kids/parent",
  "/kids/learn",
  "/kids/quiz",
] as const;

export const INDEX_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
export const NOINDEX_ROBOTS = "noindex, nofollow";

/** True for routes that must never be indexed (auth/app/private/gated). */
export const isPrivateRoute = (pathname: string): boolean => {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (
    PRIVATE_ROUTE_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`),
    )
  ) {
    return true;
  }
  // Academy lesson pages (/academy/:courseId/:lessonId) are plan-gated;
  // the catalogue (/academy) and course pages stay indexable.
  if (/^\/academy\/[^/]+\/[^/]+$/.test(path)) return true;
  return false;
};

export const robotsMetaForRoute = (pathname: string): string =>
  isPrivateRoute(pathname) ? NOINDEX_ROBOTS : INDEX_ROBOTS;
