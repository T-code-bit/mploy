import { isNativeApp, fetchAppReleaseMetadata, APP_VERSION, type AppReleaseMetadata } from "@/lib/app-download";
import { isStandalonePwa } from "@/lib/pwa";

/** True inside the installed app (Capacitor APK or installed PWA). `?app=1` forces it for QA. */
export const isAppMode = (): boolean => {
  if (typeof window === "undefined") return false;
  if (isNativeApp() || isStandalonePwa()) return true;
  try {
    if (new URLSearchParams(window.location.search).get("app") === "1") {
      localStorage.setItem("mploy-app-mode", "1");
      return true;
    }
    return localStorage.getItem("mploy-app-mode") === "1" && window.matchMedia("(max-width: 1024px)").matches;
  } catch { return false; }
};

export const compareVersions = (a: string, b: string): number => {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
};

export interface UpdateInfo { available: boolean; release: AppReleaseMetadata | null; current: string }
export const checkForUpdate = async (): Promise<UpdateInfo> => {
  const release = await fetchAppReleaseMetadata();
  return { current: APP_VERSION, release, available: !!release && compareVersions(release.version, APP_VERSION) > 0 };
};

export interface NotificationPrefs { jobAlerts: boolean; academyReminders: boolean; eventReminders: boolean; announcements: boolean }
export const DEFAULT_PREFS: NotificationPrefs = { jobAlerts: false, academyReminders: false, eventReminders: false, announcements: true };
const PREFS_KEY = "mploy-notification-prefs";
export const loadPrefs = (): NotificationPrefs => {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") }; }
  catch { return { ...DEFAULT_PREFS }; }
};
export const savePrefs = (p: NotificationPrefs): void => {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* private mode */ }
};

export interface AppNotification { id: string; title: string; body: string; href: string; at: string; kind: "update" | "event" | "announcement" }
const READ_KEY = "mploy-notifications-read";
export const loadReadIds = (): Set<string> => {
  try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? "[]")); } catch { return new Set(); }
};
export const markAllRead = (items: AppNotification[]): void => {
  try { localStorage.setItem(READ_KEY, JSON.stringify(items.map((i) => i.id))); } catch { /* ignore */ }
  window.dispatchEvent(new Event("mploy:notifications-changed"));
};

/**
 * In-app notification center feed. There is no per-user notifications table
 * yet, so this surfaces honest platform items: app updates (release.json)
 * and upcoming published events. No fabricated personal alerts.
 */
export const fetchAppNotifications = async (): Promise<AppNotification[]> => {
  const items: AppNotification[] = [];
  const update = await checkForUpdate().catch(() => null);
  if (update?.available && update.release) {
    items.push({ id: `update-${update.release.version}`, kind: "update", title: `M-Ploy App ${update.release.version} is available`, body: "Tap to download the latest version with the newest features and fixes.", href: "/download", at: update.release.releasedAt });
  }
  try {
    const { eventsDb } = await import("@/lib/events-db");
    const { data } = await eventsDb.from("events").select("slug,title,start_at,venue").eq("is_published", true).gte("start_at", new Date().toISOString()).order("start_at").limit(5);
    for (const e of (data ?? []) as Array<{ slug: string; title: string; start_at: string; venue: string | null }>) {
      items.push({ id: `event-${e.slug}`, kind: "event", title: e.title, body: `${new Date(e.start_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}${e.venue ? ` · ${e.venue}` : ""}`, href: `/events/${e.slug}`, at: e.start_at });
    }
  } catch { /* events are best-effort */ }
  items.push({ id: "welcome-1.4.0", kind: "announcement", title: "M-Ploy App 1.4.0 is here", body: "Biometric app lock (fingerprint/face + PIN), authenticator 2FA, QR share and linked devices — set them up in Settings.", href: "/app/settings", at: "2026-12-22T07:49:00+03:00" });
  items.push({ id: "welcome-1.3.1", kind: "announcement", title: "M-Ploy App 1.3.1 is here", body: "Share the app with a QR code or link, and link another device from Settings — sign in with the same account and everything syncs.", href: "/app/settings", at: "2026-12-22T07:47:00+03:00" });
  items.push({ id: "welcome-1.3.0", kind: "announcement", title: "M-Ploy App 1.3.0 is here", body: "A detailed, information-packed home screen — jobs, Academy progress, certificate goal, plans, book, FAQs and more, all in one scroll.", href: "/", at: "2026-12-22T07:41:00+03:00" });
  items.push({ id: "welcome-1.2.2", kind: "announcement", title: "M-Ploy App 1.2.2 is here", body: "Roomier app home and top bar — welcome screen spacing fixed, plus Academy certificate for Premium graduates.", href: "/app/more", at: "2026-12-22T00:00:00+03:00" });
  return items;
};
