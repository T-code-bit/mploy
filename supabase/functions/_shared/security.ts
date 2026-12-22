// Shared security helpers for Edge Functions.
//
// NOTE on throttling: DbAttemptLimiter (access_code_attempts table + RPCs,
// migration 20261222180000) is the authoritative distributed lockout for
// access codes and password login. AttemptLimiter is in-memory/per-isolate
// and is kept only as a fallback if the DB call fails, plus for low-risk
// throttles (newsletter unsubscribe).

const encoder = new TextEncoder();

/**
 * Constant-time string comparison. Both values are hashed first so the
 * comparison loop always runs over 32 bytes regardless of input length.
 */
export async function constantTimeEqual(
  supplied: string,
  expected: string,
): Promise<boolean> {
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(supplied)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let mismatch = 0;
  for (let i = 0; i < left.length; i += 1) mismatch |= left[i] ^ right[i];
  return mismatch === 0;
}

type AttemptRecord = { failures: number; lockedUntil: number; lastSeen: number };

export class AttemptLimiter {
  private records = new Map<string, AttemptRecord>();

  constructor(
    private maxFailures = 5,
    private lockoutMs = 15 * 60 * 1000,
    private windowMs = 15 * 60 * 1000,
  ) {}

  /** Milliseconds until the key may retry, or 0 when not locked out. */
  retryAfterMs(key: string): number {
    const record = this.records.get(key);
    if (!record) return 0;
    return Math.max(0, record.lockedUntil - Date.now());
  }

  recordFailure(key: string): void {
    const now = Date.now();
    // Opportunistic cleanup so the map cannot grow without bound.
    if (this.records.size > 10_000) {
      for (const [k, v] of this.records) {
        if (now - v.lastSeen > this.windowMs && v.lockedUntil <= now) {
          this.records.delete(k);
        }
      }
    }
    const existing = this.records.get(key);
    const failures = existing && now - existing.lastSeen <= this.windowMs
      ? existing.failures + 1
      : 1;
    this.records.set(key, {
      failures,
      lockedUntil: failures >= this.maxFailures ? now + this.lockoutMs : 0,
      lastSeen: now,
    });
  }

  recordSuccess(key: string): void {
    this.records.delete(key);
  }
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Database-backed attempt limiter. Keys are hashed before storage so no raw
 * IP/email lands in access_code_attempts. Falls back to the per-isolate
 * limiter if the RPC errors, so a DB hiccup never disables throttling.
 */
export class DbAttemptLimiter {
  // Shared per-isolate fallback per scope, so constructing a limiter per
  // request does not reset in-memory state when the DB is unreachable.
  private static fallbacks = new Map<string, AttemptLimiter>();
  private fallback: AttemptLimiter;

  constructor(
    private admin: any,
    private scope: string,
    private maxFailures = 5,
    private lockoutSeconds = 15 * 60,
    private windowSeconds = 15 * 60,
  ) {
    let existing = DbAttemptLimiter.fallbacks.get(scope);
    if (!existing) {
      existing = new AttemptLimiter(maxFailures, lockoutSeconds * 1000, windowSeconds * 1000);
      DbAttemptLimiter.fallbacks.set(scope, existing);
    }
    this.fallback = existing;
  }

  private keyHash(key: string): Promise<string> {
    return sha256Hex(`${this.scope}:${key}`);
  }

  /** Seconds until the key may retry, or 0 when not locked out. */
  async retryAfterSeconds(key: string): Promise<number> {
    try {
      const { data, error } = await this.admin.rpc("access_lockout_retry_seconds", {
        p_scope: this.scope,
        p_key_hash: await this.keyHash(key),
      });
      if (error) throw error;
      return Math.max(0, Number(data) || 0, Math.ceil(this.fallback.retryAfterMs(key) / 1000));
    } catch (err) {
      console.error(`lockout check failed (${this.scope}):`, err instanceof Error ? err.message : err);
      return Math.ceil(this.fallback.retryAfterMs(key) / 1000);
    }
  }

  /** Records a failure; returns lockout seconds remaining (0 if not locked). */
  async recordFailure(key: string): Promise<number> {
    this.fallback.recordFailure(key);
    try {
      const { data, error } = await this.admin.rpc("record_access_failure", {
        p_scope: this.scope,
        p_key_hash: await this.keyHash(key),
        p_max_failures: this.maxFailures,
        p_window_seconds: this.windowSeconds,
        p_lockout_seconds: this.lockoutSeconds,
      });
      if (error) throw error;
      return Math.max(0, Number(data) || 0);
    } catch (err) {
      console.error(`lockout record failed (${this.scope}):`, err instanceof Error ? err.message : err);
      return Math.ceil(this.fallback.retryAfterMs(key) / 1000);
    }
  }

  async recordSuccess(key: string): Promise<void> {
    this.fallback.recordSuccess(key);
    try {
      const { error } = await this.admin.rpc("record_access_success", {
        p_scope: this.scope,
        p_key_hash: await this.keyHash(key),
      });
      if (error) throw error;
    } catch (err) {
      console.error(`lockout clear failed (${this.scope}):`, err instanceof Error ? err.message : err);
    }
  }
}

/** Best-effort client IP for throttling keys (never trusted for authz). */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("cf-connecting-ip") || "unknown";
}

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type SubscriptionTier = "free" | "basic" | "premium";

/**
 * Active paid tier for a user, from the server-owned paystack_subscribers
 * table (written only by the Paystack webhook / checkout functions).
 * Admins are treated as premium so staff can use premium tooling.
 */
export async function activeTier(
  admin: any,
  userId: string,
): Promise<SubscriptionTier> {
  const { data: isAdmin } = await admin.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (isAdmin) return "premium";
  const { data } = await admin
    .from("paystack_subscribers")
    .select("tier, status, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data || data.status !== "active") return "free";
  if (
    data.current_period_end &&
    new Date(data.current_period_end).getTime() < Date.now()
  ) {
    return "free";
  }
  return data.tier === "premium" || data.tier === "basic" ? data.tier : "free";
}
