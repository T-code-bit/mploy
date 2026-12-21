/**
 * Scroll restoration store.
 *
 * When a reader taps a card/row that navigates to a detail page, we save
 * the list route's scroll position plus the tapped element's
 * `data-scroll-id` in sessionStorage. When they come back — browser back
 * (POP) or an in-app back link that marks a restore intent — the list
 * page restores to that exact element instead of the top of the page.
 *
 * The store helpers are pure (storage is injected) so they can be unit
 * tested without a browser. The React side lives in
 * `src/hooks/useScrollRestoration.ts`.
 */

export interface ScrollEntry {
  scrollY: number;
  /** `data-scroll-id` of the tapped element, when one was tapped. */
  elementId: string | null;
  savedAt: number;
}

export interface KeyValueStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const ENTRY_PREFIX = "mploy-scroll:";
const PENDING_KEY = "mploy-scroll:pending-restore";

export const scrollStorageKey = (routeKey: string): string => `${ENTRY_PREFIX}${routeKey}`;

export const saveScrollEntry = (
  storage: KeyValueStorage,
  routeKey: string,
  entry: { scrollY: number; elementId?: string | null },
  now: number = Date.now(),
): ScrollEntry => {
  const saved: ScrollEntry = {
    scrollY: Number.isFinite(entry.scrollY) ? Math.max(0, entry.scrollY) : 0,
    elementId: entry.elementId ?? null,
    savedAt: now,
  };
  try {
    storage.setItem(scrollStorageKey(routeKey), JSON.stringify(saved));
  } catch {
    /* storage unavailable (private mode / quota) — restoration just won't happen */
  }
  return saved;
};

export const readScrollEntry = (
  storage: KeyValueStorage,
  routeKey: string,
): ScrollEntry | null => {
  try {
    const raw = storage.getItem(scrollStorageKey(routeKey));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { scrollY, elementId, savedAt } = parsed as Record<string, unknown>;
    if (typeof scrollY !== "number" || !Number.isFinite(scrollY) || scrollY < 0) return null;
    return {
      scrollY,
      elementId: typeof elementId === "string" && elementId.length > 0 ? elementId : null,
      savedAt: typeof savedAt === "number" ? savedAt : 0,
    };
  } catch {
    return null;
  }
};

export const clearScrollEntry = (storage: KeyValueStorage, routeKey: string): void => {
  try {
    storage.removeItem(scrollStorageKey(routeKey));
  } catch {
    /* ignore */
  }
};

/**
 * In-app back links call this before navigating so the destination knows
 * this arrival is a "return", not a fresh forward navigation.
 */
export const markRestoreIntent = (storage: KeyValueStorage, routeKey: string): void => {
  try {
    storage.setItem(PENDING_KEY, routeKey);
  } catch {
    /* ignore */
  }
};

export const hasRestoreIntent = (storage: KeyValueStorage, routeKey: string): boolean => {
  try {
    return storage.getItem(PENDING_KEY) === routeKey;
  } catch {
    return false;
  }
};

/** Reads and clears the pending restore intent for `routeKey`. */
export const consumeRestoreIntent = (storage: KeyValueStorage, routeKey: string): boolean => {
  if (!hasRestoreIntent(storage, routeKey)) return false;
  try {
    storage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
  return true;
};

/**
 * Restore only when returning: a browser back/forward (POP) or an in-app
 * back link that marked an intent — and only when we actually saved a
 * position for that route. Fresh forward navigation starts at the top.
 */
export const shouldRestoreScroll = (args: {
  navigationType: string;
  hasEntry: boolean;
  hasIntent: boolean;
}): boolean => args.hasEntry && (args.navigationType === "POP" || args.hasIntent);

/** sessionStorage when available; null in SSR/tests without it. */
export const getSessionStorage = (): KeyValueStorage | null => {
  try {
    if (typeof window === "undefined") return null;
    return window.sessionStorage;
  } catch {
    return null;
  }
};

/**
 * Call from the click handler of a card/row that is about to navigate
 * away from `routeKey`, passing the tapped element's `data-scroll-id`.
 */
export const rememberScrollPosition = (routeKey: string, elementId?: string | null): void => {
  const storage = getSessionStorage();
  if (!storage || typeof window === "undefined") return;
  saveScrollEntry(storage, routeKey, { scrollY: window.scrollY, elementId: elementId ?? null });
};

/** Call from an in-app back link pointing at `routeKey`. */
export const requestScrollRestore = (routeKey: string): void => {
  const storage = getSessionStorage();
  if (!storage) return;
  markRestoreIntent(storage, routeKey);
};

/** True when arriving at `routeKey` should restore rather than scroll to top. */
export const willRestoreScroll = (routeKey: string, navigationType: string): boolean => {
  const storage = getSessionStorage();
  if (!storage) return false;
  return shouldRestoreScroll({
    navigationType,
    hasEntry: readScrollEntry(storage, routeKey) !== null,
    hasIntent: hasRestoreIntent(storage, routeKey),
  });
};
