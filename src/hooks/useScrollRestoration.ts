import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import {
  consumeRestoreIntent,
  getSessionStorage,
  readScrollEntry,
  shouldRestoreScroll,
  type ScrollEntry,
} from "@/lib/scroll-restore";

/**
 * Route-level scroll behaviour for list → detail → back flows.
 *
 * - Returning (browser back/forward, or an in-app back link that called
 *   `requestScrollRestore`) restores the exact tapped element saved by
 *   `rememberScrollPosition`: it is scrolled into the centre of the
 *   viewport (elements carry `scroll-margin-top` for the fixed header)
 *   and receives focus. If the element is gone, the saved scrollY is used.
 * - Fresh forward navigation focuses the page heading
 *   (`[data-route-heading]`) so keyboard/screen-reader users start at the
 *   top of the new page; `ScrollToTop` handles the visual scroll.
 *
 * Restoration retries across a few frames/timeouts because lazy routes
 * and images can shift layout after first paint. Any user scroll/key
 * interaction cancels pending retries so we never fight the reader.
 */
const useScrollRestoration = (routeKey: string) => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const handledKey = useRef<string | null>(null);

  useEffect(() => {
    // A URL hash (e.g. /#pricing) owns scrolling via HashScroll in App.
    if (location.hash) return;
    const visitKey = `${routeKey}|${location.key}`;
    if (handledKey.current === visitKey) return;
    handledKey.current = visitKey;

    const storage = getSessionStorage();
    const entry: ScrollEntry | null = storage ? readScrollEntry(storage, routeKey) : null;
    const hasIntent = storage ? consumeRestoreIntent(storage, routeKey) : false;
    const restore = shouldRestoreScroll({
      navigationType,
      hasEntry: entry !== null,
      hasIntent,
    });

    let cancelled = false;
    let focused = false;
    const timers: number[] = [];
    const cancel = () => {
      cancelled = true;
    };
    const interactionEvents: Array<keyof WindowEventMap> = ["wheel", "touchmove", "keydown"];
    interactionEvents.forEach((event) =>
      window.addEventListener(event, cancel, { once: true, passive: true }),
    );

    const focusHeading = () => {
      const heading = document.querySelector<HTMLElement>("[data-route-heading]");
      heading?.focus({ preventScroll: true });
    };

    const attemptRestore = () => {
      if (cancelled || !entry) return;
      const el = entry.elementId
        ? document.querySelector<HTMLElement>(
            `[data-scroll-id="${CSS.escape(entry.elementId)}"]`,
          )
        : null;
      if (el) {
        el.scrollIntoView({ block: "center", behavior: "auto" });
        if (!focused) {
          focused = true;
          const focusable =
            el.matches("a[href], button, [tabindex]")
              ? el
              : el.querySelector<HTMLElement>("a[href], button, [tabindex]");
          if (focusable) {
            focusable.focus({ preventScroll: true });
          } else {
            el.tabIndex = -1;
            el.focus({ preventScroll: true });
          }
        }
      } else {
        window.scrollTo(0, entry.scrollY);
        if (!focused) {
          focused = true;
          focusHeading();
        }
      }
    };

    if (restore && entry) {
      const raf = requestAnimationFrame(attemptRestore);
      timers.push(window.setTimeout(attemptRestore, 120));
      timers.push(window.setTimeout(attemptRestore, 400));
      return () => {
        cancelAnimationFrame(raf);
        timers.forEach((t) => window.clearTimeout(t));
        interactionEvents.forEach((event) => window.removeEventListener(event, cancel));
      };
    }

    const raf = requestAnimationFrame(() => {
      if (!cancelled) focusHeading();
    });
    return () => {
      cancelAnimationFrame(raf);
      interactionEvents.forEach((event) => window.removeEventListener(event, cancel));
    };
  }, [routeKey, location.key, location.hash, navigationType]);
};

export default useScrollRestoration;
