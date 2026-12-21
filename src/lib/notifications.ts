import { Capacitor } from "@capacitor/core";
import { isNativeApp } from "@/lib/app-download";
import type { NotificationPrefs } from "@/lib/app-shell";

export type PermissionState = "granted" | "denied" | "prompt" | "unsupported";

export const notificationPermission = async (): Promise<PermissionState> => {
  if (isNativeApp()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const s = await LocalNotifications.checkPermissions();
      return s.display === "granted" ? "granted" : s.display === "denied" ? "denied" : "prompt";
    } catch { return "unsupported"; }
  }
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission === "default" ? "prompt" : Notification.permission;
};

export const requestNotificationPermission = async (): Promise<PermissionState> => {
  if (isNativeApp()) {
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      const s = await LocalNotifications.requestPermissions();
      return s.display === "granted" ? "granted" : "denied";
    } catch { return "unsupported"; }
  }
  if (typeof Notification === "undefined") return "unsupported";
  const p = await Notification.requestPermission();
  return p === "default" ? "prompt" : p;
};

const ACADEMY_ID = 1101;
const EVENTS_ID = 1102;

/** Schedule/cancel opt-in local reminders. No-op on web (no reliable scheduling API). */
export const syncLocalReminders = async (prefs: NotificationPrefs): Promise<void> => {
  if (!isNativeApp()) return;
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.cancel({ notifications: [{ id: ACADEMY_ID }, { id: EVENTS_ID }] }).catch(() => undefined);
    const toSchedule = [];
    if (prefs.academyReminders) {
      toSchedule.push({
        id: ACADEMY_ID, title: "Your Academy lesson is waiting",
        body: "Pick up where you left off in the M-Ploy Skills Academy.",
        schedule: { on: { hour: 9, minute: 0 }, allowWhileIdle: false },
        extra: { href: "/academy" },
      });
    }
    if (prefs.eventReminders) {
      toSchedule.push({
        id: EVENTS_ID, title: "M-Ploy events this week",
        body: "Check upcoming career events and register your spot.",
        schedule: { on: { weekday: 2, hour: 9, minute: 0 }, allowWhileIdle: false },
        extra: { href: "/events" },
      });
    }
    if (toSchedule.length) await LocalNotifications.schedule({ notifications: toSchedule });
  } catch { /* reminders are best-effort */ }
};

/** Tap on a local notification deep-links into the app. Call once at startup. */
export const initNotificationTaps = (): void => {
  if (!isNativeApp()) return;
  void import("@capacitor/local-notifications").then(({ LocalNotifications }) => {
    void LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
      const href = (action.notification.extra as { href?: string } | undefined)?.href;
      if (href) window.location.assign(href);
    });
  }).catch(() => undefined);
};

/**
 * Remote push scaffolding. Real push needs a Firebase project (FCM):
 * google-services.json in android/app + a server sender. Until Brian adds
 * that, this reports honestly instead of pretending push is live.
 */
export const pushStatus = (): { ready: boolean; note: string } => ({
  ready: false,
  note: Capacitor.isNativePlatform()
    ? "Remote push needs Firebase (FCM) setup — local reminders and the in-app inbox work now."
    : "Remote push needs Firebase (FCM) setup — the in-app inbox works now.",
});

export const shareContent = async (title: string, text: string, url: string): Promise<boolean> => {
  if (isNativeApp()) {
    try {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title, text, url, dialogTitle: title });
      return true;
    } catch { return false; }
  }
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return true; } catch { return false; }
  }
  try { await navigator.clipboard.writeText(url); return true; } catch { return false; }
};

export const hapticTap = (): void => {
  if (!isNativeApp()) return;
  void import("@capacitor/haptics").then(({ Haptics, ImpactStyle }) =>
    Haptics.impact({ style: ImpactStyle.Light })).catch(() => undefined);
};
