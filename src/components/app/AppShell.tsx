import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, Briefcase, GraduationCap, Bot, LayoutGrid, Bell, WifiOff, Download, RefreshCw, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { isAppMode, fetchAppNotifications, loadReadIds, checkForUpdate } from "@/lib/app-shell";
import { saveLastRoute, loadLastRoute } from "@/lib/app-state";
import { hapticTap } from "@/lib/notifications";
import { isNativeApp, APK_DOWNLOAD_URL } from "@/lib/app-download";
import mployLogo from "@/assets/mploy-logo.png";

const TABS = [
  { label: "Home", href: "/", icon: Home, match: (p: string) => p === "/" },
  { label: "Jobs", href: "/jobs", icon: Briefcase, match: (p: string) => p.startsWith("/jobs") },
  { label: "Academy", href: "/academy", icon: GraduationCap, match: (p: string) => p.startsWith("/academy") },
  { label: "Coach", href: "#coach", icon: Bot, match: () => false },
  { label: "More", href: "/app/more", icon: LayoutGrid, match: (p: string) => p.startsWith("/app/") || ["/shop", "/events", "/profile", "/dashboard", "/cv-builder"].some((x) => p.startsWith(x)) },
];

const HIDDEN = ["/kids", "/admin", "/auth", "/reset-password"];

/** Native-feel chrome for the installed app only; the website is untouched. */
const AppShell = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [appMode] = useState(isAppMode);
  const [unread, setUnread] = useState(0);
  const [offline, setOffline] = useState(typeof navigator !== "undefined" && !navigator.onLine);
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const [swUpdate, setSwUpdate] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);

  const hidden = HIDDEN.some((h) => pathname === h || pathname.startsWith(`${h}/`));

  // Restore exact place on relaunch (once per launch, from home only).
  useEffect(() => {
    if (!appMode) return;
    try {
      if (!sessionStorage.getItem("mploy-route-restored")) {
        sessionStorage.setItem("mploy-route-restored", "1");
        const last = loadLastRoute();
        if (last && last !== "/" && window.location.pathname === "/") navigate(last, { replace: true });
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appMode]);
  useEffect(() => { if (appMode) saveLastRoute(pathname); }, [appMode, pathname]);

  useEffect(() => {
    if (!appMode) return;
    document.documentElement.classList.add("mploy-app-mode");
    const refreshBadge = () => {
      void fetchAppNotifications().then((items) => {
        const read = loadReadIds();
        setUnread(items.filter((i) => !read.has(i.id)).length);
      }).catch(() => undefined);
    };
    refreshBadge();
    window.addEventListener("mploy:notifications-changed", refreshBadge);
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    const onSw = () => setSwUpdate(true);
    const onCoachOpen = () => setCoachOpen(true);
    const onCoachClosed = () => setCoachOpen(false);
    window.addEventListener("mploy:coach-opened", onCoachOpen);
    window.addEventListener("mploy:coach-closed", onCoachClosed);
    window.addEventListener("mploy:sw-update", onSw);
    if (isNativeApp()) {
      void checkForUpdate().then((u) => { if (u.available && u.release) setUpdateVersion(u.release.version); }).catch(() => undefined);
    }
    // Resume refresh: re-check badge/update when the app returns to foreground.
    const onVisible = () => { if (document.visibilityState === "visible") refreshBadge(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("mploy:notifications-changed", refreshBadge);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("mploy:sw-update", onSw);
      window.removeEventListener("mploy:coach-opened", onCoachOpen);
      window.removeEventListener("mploy:coach-closed", onCoachClosed);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [appMode]);

  if (!appMode || hidden) return null;

  const initials = (profile?.full_name ?? user?.email ?? "M").slice(0, 1).toUpperCase();

  return (
    <>
      {/* Top app bar */}
      <header className="fixed top-0 inset-x-0 z-50 bg-background/95 backdrop-blur border-b border-border pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between gap-3 px-5 h-16 max-w-3xl mx-auto">
          <Link to="/" className="flex items-center gap-2.5 shrink-0 py-1" aria-label="M-Ploy home">
            <span className="relative block h-10 w-9 overflow-hidden shrink-0" aria-hidden>
              {/* Logo artwork has large built-in whitespace; crop to the mark. */}
              <img src={mployLogo} alt="" className="absolute left-1/2 top-1/2 h-[72px] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 object-contain mix-blend-multiply" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-foreground">M-Ploy</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Refresh" className="h-11 w-11 flex items-center justify-center rounded-full hover:bg-muted" onClick={() => window.location.reload()}>
              <RefreshCw className="h-5 w-5 text-muted-foreground" />
            </button>
            <Link to="/app/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} className="relative h-11 w-11 flex items-center justify-center rounded-full hover:bg-muted">
              <Bell className="h-5 w-5 text-foreground" />
              {unread > 0 && (
                <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">{unread > 9 ? "9+" : unread}</span>
              )}
            </Link>
            <Link to={user ? "/profile" : "/auth"} aria-label={user ? "Your profile" : "Sign in"} className="ml-1.5 h-10 w-10 shrink-0 rounded-full bg-primary text-primary-foreground font-bold flex items-center justify-center overflow-hidden">
              {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : initials}
            </Link>
          </div>
        </div>
        {offline && (
          <div className="bg-amber-500 text-white text-xs font-medium text-center py-1.5 px-4 flex items-center justify-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" /> You're offline — showing saved content. Some features need a connection.
          </div>
        )}
        {!dismissed && updateVersion && (
          <div className="bg-primary text-primary-foreground text-sm py-2 px-4 flex items-center justify-center gap-3">
            <span>Update available: M-Ploy App {updateVersion}</span>
            <a href={APK_DOWNLOAD_URL} className="font-bold underline inline-flex items-center gap-1"><Download className="h-4 w-4" /> Update</a>
            <button type="button" aria-label="Dismiss update" onClick={() => setDismissed(true)}><X className="h-4 w-4" /></button>
          </div>
        )}
        {!dismissed && swUpdate && !updateVersion && (
          <div className="bg-primary text-primary-foreground text-sm py-2 px-4 flex items-center justify-center gap-3">
            <span>A new version of M-Ploy is ready.</span>
            <button type="button" className="font-bold underline" onClick={() => window.location.reload()}>Refresh</button>
            <button type="button" aria-label="Dismiss" onClick={() => setDismissed(true)}><X className="h-4 w-4" /></button>
          </div>
        )}
      </header>
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-top))]" />

      {/* Bottom tab bar */}
      <nav aria-label="App" className="fixed bottom-0 inset-x-0 z-[70] bg-background/95 backdrop-blur border-t border-border pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 max-w-3xl mx-auto">
          {TABS.map((tab) => {
            const active = tab.href === "#coach" ? coachOpen : tab.match(pathname);
            const Icon = tab.icon;
            return (
              <button
                key={tab.label}
                type="button"
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium ${active ? "text-primary" : "text-muted-foreground"}`}
                onClick={() => {
                  hapticTap();
                  if (tab.href === "#coach") window.dispatchEvent(new Event(coachOpen ? "mploy:close-coach" : "mploy:open-coach"));
                  else navigate(tab.href);
                }}
              >
                <span className={`px-4 py-1 rounded-full ${active ? "bg-primary/10" : ""}`}><Icon className="h-5 w-5" /></span>
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

/** Bottom clearance so page content never hides behind the tab bar. Render after Routes. */
export const AppShellBottomSpacer = () => {
  const { pathname } = useLocation();
  const [appMode] = useState(isAppMode);
  const hidden = HIDDEN.some((h) => pathname === h || pathname.startsWith(`${h}/`));
  if (!appMode || hidden) return null;
  return <div aria-hidden className="h-[calc(4.5rem+env(safe-area-inset-bottom))]" />;
};

export default AppShell;
