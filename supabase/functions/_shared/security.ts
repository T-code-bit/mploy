// Shared security helpers for Edge Functions.
//
// NOTE on throttling: AttemptLimiter is in-memory and therefore per-isolate.
// Supabase may run several isolates, so it slows credential guessing but is
// not a hard distributed limit. It is defence-in-depth on top of long,
// randomly generated access codes (see SECURITY.md rotation steps); a
// database-backed limiter can replace it without changing call sites.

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
