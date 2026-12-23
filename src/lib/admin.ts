/**
 * Pure helpers for the admin console (`/admin`).
 *
 * Everything here is side-effect free and unit-tested in `admin.test.ts`:
 * Nairobi-time date formatting, KES amounts, PII masking (phone numbers and
 * Paystack customer/subscription codes), status badges, client-side search
 * and pagination over capped list queries, subscription tier pricing, the
 * admin tab model, and edge-function error extraction.
 */

export const ADMIN_VIEWS = [
  "overview",
  "jobs",
  "applications",
  "users",
  "reviews",
  "transactions",
  "subscribers",
  "messages",
  "broadcast",
  "kids",
  "marketplace",
  "events",
  "sponsors",
  "success",
  "settings",
] as const;

export type AdminView = (typeof ADMIN_VIEWS)[number];

export const isAdminView = (value: unknown): value is AdminView =>
  typeof value === "string" && (ADMIN_VIEWS as readonly string[]).includes(value);

/**
 * Resolve the active admin tab. The `?tab=` query parameter wins; the legacy
 * `#hash` form (used before this pass) is honoured when there is no valid
 * `?tab=`; anything else falls back to the overview.
 */
export const parseAdminTab = (
  search: string | URLSearchParams | null | undefined,
  hash?: string | null,
): AdminView => {
  const params =
    search instanceof URLSearchParams
      ? search
      : new URLSearchParams(search?.startsWith("?") ? search.slice(1) : search ?? "");
  const tab = params.get("tab");
  if (isAdminView(tab)) return tab;
  const legacy = (hash ?? "").replace(/^#/, "").trim();
  if (isAdminView(legacy)) return legacy;
  return "overview";
};

/** Rows shown per page in admin lists (client-side pagination). */
export const PAGE_SIZE = 25;

/** Hard cap on rows fetched per admin list query. */
export const ADMIN_LIST_LIMIT = 500;

/** Admin queries stay fresh for this long before a background refetch. */
export const ADMIN_STALE_TIME_MS = 30_000;

const ADMIN_LOCALE = "en-KE";
const ADMIN_TIME_ZONE = "Africa/Nairobi";

const toValidDate = (value: string | number | Date | null | undefined): Date | null => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** e.g. "21 Dec 2026" in Africa/Nairobi; "—" for missing/invalid input. */
export const formatAdminDate = (
  value: string | number | Date | null | undefined,
): string => {
  const date = toValidDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(ADMIN_LOCALE, {
    timeZone: ADMIN_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

/** e.g. "21 Dec 2026, 9:08 pm" in Africa/Nairobi; "—" for missing/invalid input. */
export const formatAdminDateTime = (
  value: string | number | Date | null | undefined,
): string => {
  const date = toValidDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(ADMIN_LOCALE, {
    timeZone: ADMIN_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
};

/** Whole-shilling KES amount, e.g. 1999 -> "KES 1,999"; "—" when unknown. */
export const formatKesAmount = (
  value: number | string | null | undefined,
): string => {
  if (value === null || value === undefined || value === "") return "—";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return `KES ${Math.round(amount).toLocaleString(ADMIN_LOCALE)}`;
};

/**
 * Mask a phone number for list display, keeping only a recognisable prefix
 * and the last three digits: "+254735844320" -> "+254 ••• ••• 320",
 * "0735844320" -> "07•• ••• 320". Missing input -> "—".
 */
export const maskPhone = (value: string | null | undefined): string => {
  const raw = (value ?? "").trim();
  if (!raw) return "—";
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 4) return "•••";
  const lastThree = digits.slice(-3);
  if (raw.startsWith("+") && digits.length > 9) {
    // Keep the country code (everything before the 9-digit subscriber part).
    const countryCode = digits.slice(0, digits.length - 9);
    return `+${countryCode} ••• ••• ${lastThree}`;
  }
  if (digits.startsWith("0") && digits.length >= 9) {
    return `${digits.slice(0, 2)}•• ••• ${lastThree}`;
  }
  return `••• ••• ${lastThree}`;
};

/**
 * Mask a Paystack customer/subscription code, keeping a short type prefix
 * (e.g. "CUS_"/"SUB_") and the last four characters:
 * "CUS_abcd1234" -> "CUS_•••1234". Missing input -> "—".
 */
export const maskCode = (value: string | null | undefined): string => {
  const raw = (value ?? "").trim();
  if (!raw) return "—";
  if (raw.length <= 4) return "••••";
  const lastFour = raw.slice(-4);
  const prefixMatch = /^([A-Za-z]{2,4}_)/.exec(raw);
  if (prefixMatch && raw.length > prefixMatch[1].length + 4) {
    return `${prefixMatch[1]}•••${lastFour}`;
  }
  return `•••${lastFour}`;
};

export type StatusBadgeVariant = "default" | "secondary" | "destructive" | "outline";

const POSITIVE_STATUSES = new Set([
  "active",
  "approved",
  "hired",
  "shortlisted",
  "configured",
  "verified",
  "paid",
  "success",
  "successful",
  "mastered",
  "admin",
  "live",
]);

const NEUTRAL_STATUSES = new Set([
  "pending",
  "reviewing",
  "paused",
  "inactive",
  "draft",
  "employer",
  "job_seeker",
  "free",
  "basic",
  "premium",
]);

const NEGATIVE_STATUSES = new Set([
  "rejected",
  "suspended",
  "failed",
  "cancelled",
  "canceled",
  "declined",
  "error",
  "hidden",
]);

/** Map a domain status string (or boolean flag) to a Badge variant. */
export const statusBadgeVariant = (
  status: string | boolean | null | undefined,
): StatusBadgeVariant => {
  if (status === true) return "default";
  if (status === false) return "secondary";
  const normalized = (status ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (POSITIVE_STATUSES.has(normalized)) return "default";
  if (NEUTRAL_STATUSES.has(normalized)) return "secondary";
  if (NEGATIVE_STATUSES.has(normalized)) return "destructive";
  return "outline";
};

/** Human label for a status value: "job_seeker" -> "Job seeker". */
export const statusLabel = (status: string | boolean | null | undefined): string => {
  if (status === true) return "Active";
  if (status === false) return "Inactive";
  const normalized = (status ?? "").trim().replace(/[_-]+/g, " ");
  if (!normalized) return "—";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

/** A searchable field: either a row key or an accessor (for joined data). */
export type SearchField<T> = keyof T | ((row: T) => unknown);

/**
 * Case-insensitive client-side search. Every whitespace-separated token in
 * the query must appear in at least one of the given fields. An empty query
 * returns the rows unchanged (same order).
 */
export const filterBySearch = <T>(
  rows: readonly T[],
  query: string | null | undefined,
  fields: readonly SearchField<T>[],
): T[] => {
  const tokens = (query ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [...rows];
  return rows.filter((row) => {
    const haystack = fields
      .map((field) => {
        const value = typeof field === "function" ? field(row) : row[field];
        return value === null || value === undefined ? "" : String(value);
      })
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
};

export interface PaginatedRows<T> {
  items: T[];
  /** Clamped 1-based page actually returned. */
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  /** 1-based index of the first item shown; 0 when there are no rows. */
  start: number;
  /** 1-based index of the last item shown; 0 when there are no rows. */
  end: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

/** Slice `rows` for `page` (1-based, clamped into range). */
export const paginate = <T>(
  rows: readonly T[],
  page: number,
  pageSize: number = PAGE_SIZE,
): PaginatedRows<T> => {
  const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? Math.floor(pageSize) : PAGE_SIZE;
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const requested = Number.isFinite(page) ? Math.floor(page) : 1;
  const safePage = Math.min(Math.max(1, requested), totalPages);
  const offset = (safePage - 1) * safePageSize;
  const items = rows.slice(offset, offset + safePageSize);
  return {
    items,
    page: safePage,
    pageSize: safePageSize,
    total,
    totalPages,
    start: total === 0 ? 0 : offset + 1,
    end: offset + items.length,
    hasPrevious: safePage > 1,
    hasNext: safePage < totalPages,
  };
};

/** Monthly price in whole KES for a subscription tier; 0 when unknown/free. */
export const tierPrice = (tier: string | null | undefined): number => {
  switch ((tier ?? "").trim().toLowerCase()) {
    case "basic":
      return 999;
    case "premium":
      return 1999;
    default:
      return 0;
  }
};

/** Display label for a subscription tier: "premium" -> "Premium". */
export const tierLabel = (tier: string | null | undefined): string => {
  const normalized = (tier ?? "").trim();
  if (!normalized) return "—";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase();
};

/** Best-effort human message from an unknown thrown value. */
export const errorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
};

/**
 * Extract the server-provided error from a Supabase edge-function failure.
 * The SDK wraps the HTTP response in `error.context`; its JSON body usually
 * carries `{ error: string }`. Falls back to the SDK message, then `fallback`.
 */
export const edgeFunctionErrorMessage = async (
  error: unknown,
  fallback: string,
): Promise<string> => {
  const context =
    error && typeof error === "object"
      ? (error as { context?: unknown }).context
      : undefined;
  if (context instanceof Response) {
    try {
      const payload: unknown = await context.clone().json();
      if (payload && typeof payload === "object") {
        const serverError = (payload as { error?: unknown }).error;
        if (typeof serverError === "string" && serverError.trim()) {
          return serverError;
        }
      }
    } catch {
      // Fall back to the SDK message when the response is not JSON.
    }
  }
  return errorMessage(error, fallback);
};

/** Read `{ error: string }` from an edge-function response body, if present. */
export const edgeFunctionBodyError = (data: unknown): string | null => {
  if (data && typeof data === "object") {
    const serverError = (data as { error?: unknown }).error;
    if (typeof serverError === "string" && serverError.trim()) return serverError;
  }
  return null;
};
