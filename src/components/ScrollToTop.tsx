import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { willRestoreScroll } from "@/lib/scroll-restore";

/**
 * Default route-change behaviour: start every new page at the top.
 *
 * Exception: when returning to a route that saved a scroll position
 * (browser back/forward, or an in-app back link that marked a restore
 * intent), `useScrollRestoration` on that page restores the exact tapped
 * element instead — so we must not scroll to the top first and flash the
 * hero image at the reader.
 */
const ScrollToTop = () => {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  // We manage restoration ourselves; stop the browser doing its own.
  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useEffect(() => {
    if (willRestoreScroll(pathname, navigationType)) return;
    window.scrollTo(0, 0);
  }, [pathname, navigationType]);

  return null;
};

export default ScrollToTop;
