import { useEffect } from "react";

export interface PageMetaOptions {
  description?: string;
  /** Canonical path, e.g. "/jobs". Defaults to the current pathname. */
  path?: string;
}

const SITE_ORIGIN = "https://www.go-mploy.com";
const DEFAULT_TITLE = "M-Ploy | Kenya's Career Platform \u2014 Jobs, ATS CVs & Training";

const upsertMeta = (selector: string, attrs: Record<string, string>) => {
  let el = document.head.querySelector<HTMLMetaElement | HTMLLinkElement>(selector);
  const created = !el;
  if (!el) {
    el = document.createElement(attrs.rel ? "link" : "meta") as HTMLMetaElement | HTMLLinkElement;
    document.head.appendChild(el);
  }
  const previous: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(attrs)) {
    previous[key] = el.getAttribute(key);
    el.setAttribute(key, value);
  }
  return () => {
    if (created) { el?.remove(); return; }
    for (const [key, value] of Object.entries(previous)) {
      if (value === null) el?.removeAttribute(key);
      else el?.setAttribute(key, value);
    }
  };
};

/**
 * Sets the document title and, when provided, the meta description,
 * canonical URL and Open Graph tags for the current route. Restores the
 * previous values on unmount so SPA navigation never leaks stale meta.
 */
const usePageTitle = (title: string, options: PageMetaOptions = {}) => {
  const { description, path } = options;
  useEffect(() => {
    const prevTitle = document.title;
    const fullTitle = title ? `${title} | M-Ploy` : DEFAULT_TITLE;
    document.title = fullTitle;
    const canonicalPath = path ?? window.location.pathname;
    const canonicalUrl = `${SITE_ORIGIN}${canonicalPath === "/" ? "/" : canonicalPath}`;
    const cleanups = [
      upsertMeta('link[rel="canonical"]', { rel: "canonical", href: canonicalUrl }),
      upsertMeta('meta[property="og:title"]', { property: "og:title", content: fullTitle }),
      upsertMeta('meta[property="og:url"]', { property: "og:url", content: canonicalUrl }),
    ];
    if (description) {
      cleanups.push(
        upsertMeta('meta[name="description"]', { name: "description", content: description }),
        upsertMeta('meta[property="og:description"]', { property: "og:description", content: description }),
      );
    }
    return () => { document.title = prevTitle; cleanups.forEach((fn) => fn()); };
  }, [title, description, path]);
};

export default usePageTitle;
