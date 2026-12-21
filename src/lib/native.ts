import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

const INTERNAL_HOSTS = new Set(["www.go-mploy.com", "go-mploy.com", "localhost"]);

/**
 * Native shell behaviour for the Capacitor Android app. No-ops on the web.
 * - Hardware back button: navigate back in SPA history, exit only at root.
 * - Deep links (https://www.go-mploy.com/...) open the matching SPA route.
 * - External links (Paystack checkout, WhatsApp, socials) open in the
 *   system browser / target app instead of trapping the user in the WebView.
 */
export const initNativeShell = (): void => {
  void import("@/lib/notifications").then((m) => m.initNotificationTaps()).catch(() => undefined);
  if (!Capacitor.isNativePlatform()) return;

  void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
  void StatusBar.setBackgroundColor({ color: "#ffffff" }).catch(() => undefined);
  window.setTimeout(() => void SplashScreen.hide().catch(() => undefined), 600);

  void App.addListener("backButton", ({ canGoBack }) => {
    if (window.history.state?.mployCoach) {
      // Coach sheet is open: back closes it, never exits the app.
      window.dispatchEvent(new Event("mploy:close-coach"));
    } else if (canGoBack || window.history.length > 1) {
      window.history.back();
    } else {
      void App.exitApp();
    }
  });

  void App.addListener("appUrlOpen", ({ url }) => {
    try {
      const parsed = new URL(url);
      if (INTERNAL_HOSTS.has(parsed.hostname)) {
        window.location.assign(`${parsed.pathname}${parsed.search}${parsed.hash}`);
      }
    } catch {
      // Ignore malformed deep links.
    }
  });

  document.addEventListener(
    "click",
    (event) => {
      const anchor = (event.target as HTMLElement | null)?.closest?.("a[href]") as
        | HTMLAnchorElement
        | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      if (/^(mailto:|tel:|sms:)/i.test(href)) return; // OS handles these.
      let parsed: URL;
      try {
        parsed = new URL(href, window.location.href);
      } catch {
        return;
      }
      const isExternal =
        /^https?:$/.test(parsed.protocol) && !INTERNAL_HOSTS.has(parsed.hostname);
      const opensNewTab = anchor.target === "_blank";
      if (isExternal || opensNewTab) {
        if (/^https?:$/.test(parsed.protocol)) {
          event.preventDefault();
          void Browser.open({ url: parsed.toString() }).catch(() => {
            window.open(parsed.toString(), "_blank", "noopener,noreferrer");
          });
        }
      }
    },
    true,
  );
};
