/** Durable on-device app state: closing/reopening the app restores exactly
 *  where the user left off. localStorage survives app kill in the APK/PWA;
 *  account data (profile, applications, kids profiles, listings) lives in
 *  Supabase and is re-fetched on launch. */
const PREFIX = "mploy-state-";

export const loadState = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
};
export const saveState = (key: string, value: unknown): void => {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* full/private */ }
};
export const clearState = (key: string): void => {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
};

/** Routes safe to restore on relaunch (never auth/admin/kids — Kids re-enters via PIN gate). */
export const isRestorableRoute = (path: string): boolean =>
  path.startsWith("/") && !["/auth", "/admin", "/kids", "/reset-password"].some((p) => path === p || path.startsWith(`${p}/`));

export const saveLastRoute = (path: string): void => {
  if (isRestorableRoute(path)) saveState("last-route", path);
};
export const loadLastRoute = (): string | null => {
  const r = loadState<string | null>("last-route", null);
  return r && isRestorableRoute(r) ? r : null;
};
