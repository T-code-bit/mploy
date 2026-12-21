import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Download, Smartphone, X } from "lucide-react";
import { APK_DOWNLOAD_PATH, isNativeApp } from "@/lib/app-download";
import { canPromptInstall, detectPlatform, isStandalonePwa, onInstallPromptChange, promptInstall } from "@/lib/pwa";

const DISMISSED_KEY = "mploy-app-banner-dismissed-v1";
const PROMO_LAST_SHOWN_KEY = "mploy-promotions-last-shown-v2";

/**
 * Dismissible "Get the M-Ploy app" bar for Android web visitors.
 * Never shown inside the native app, Admin, Kids, or on /download itself,
 * and not stacked on top of the once-a-day promo popup.
 */
const AppDownloadBanner = () => {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);
  const [installable, setInstallable] = useState(canPromptInstall());
  const platform = detectPlatform();
  useEffect(() => onInstallPromptChange(() => setInstallable(canPromptInstall())), []);

  const suppressed =
    pathname.startsWith("/admin") ||
    pathname === "/kids" ||
    pathname.startsWith("/kids/") ||
    pathname === "/download";

  useEffect(() => {
    if (suppressed || isNativeApp() || isStandalonePwa()) {
      setVisible(false);
      return;
    }
    try {
      if (localStorage.getItem(DISMISSED_KEY)) return;
      // Don't stack with the book/summit promo popup shown in the last day.
      const promoShown = Number(localStorage.getItem(PROMO_LAST_SHOWN_KEY) || 0);
      const promoRecent = Number.isFinite(promoShown) && Date.now() - promoShown < 60 * 60 * 1000;
      const timer = window.setTimeout(() => setVisible(true), promoRecent ? 60_000 : 2500);
      return () => window.clearTimeout(timer);
    } catch {
      const timer = window.setTimeout(() => setVisible(true), 2500);
      return () => window.clearTimeout(timer);
    }
  }, [suppressed, pathname]);

  if (!visible || suppressed) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Storage can be unavailable in privacy modes.
    }
  };

  return (
    <div
      role="region"
      aria-label="Get the M-Ploy App"
      className="fixed inset-x-3 bottom-3 z-40 sm:inset-x-auto sm:right-4 sm:max-w-sm rounded-2xl border border-border bg-card shadow-xl p-4"
    >
      <div className="flex items-start gap-3">
        <span className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <Smartphone className="h-5 w-5 text-primary" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display font-semibold text-foreground text-sm">Get the M-Ploy app</p>
          <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
            Jobs, CV builder, Academy and Kids Hub — faster on your phone.
          </p>
          <div className="mt-3 flex items-center gap-2">
{installable ? (
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-primary text-primary-foreground px-3 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" /> Install app
              </button>
            ) : platform === "android" ? (
              <a
                href={APK_DOWNLOAD_PATH}
                download="mploy.apk"
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-primary text-primary-foreground px-3 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" /> Download APK
              </a>
            ) : (
              <Link
                to="/download"
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-primary text-primary-foreground px-3 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" /> Install app
              </Link>
            )}
            <Link to="/download" className="text-xs font-medium text-primary hover:underline">
              Install guide
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss app download banner"
          className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-muted flex items-center justify-center shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default AppDownloadBanner;
