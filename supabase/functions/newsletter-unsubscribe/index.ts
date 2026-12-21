import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { AttemptLimiter, clientIp } from "../_shared/security.ts";

// Token-based newsletter unsubscribe. No auth: the per-subscriber UUID token
// (server-generated, see 20261221180000_security_hardening.sql) is the
// credential. Deploy with --no-verify-jwt (deploy-edge-functions.js does).
// GET only renders a confirmation form so mail-scanner prefetching cannot
// unsubscribe anyone; POST performs it and always returns the same response
// whether the token was valid, already used, or unknown.

const limiter = new AttemptLimiter(20, 15 * 60 * 1000);

const page = (body: string) =>
  new Response(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>M-Ploy job alerts</title></head><body style="font-family: Arial, sans-serif; background:#f4f4f7; margin:0; padding:40px 16px;"><div style="max-width:480px; margin:auto; background:#fff; border-radius:12px; padding:32px 24px; text-align:center;">${body}</div></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex",
      },
    },
  );

const donePage = () =>
  page(
    `<h1 style="color:#1a365d; font-size:20px;">You're unsubscribed</h1><p style="color:#6b7280;">You will no longer receive M-Ploy job alert emails. You can re-subscribe any time at <a href="https://go-mploy.com">go-mploy.com</a>.</p>`,
  );

Deno.serve(async (req) => {
  const url = new URL(req.url);
  let token = url.searchParams.get("token") ?? "";
  if (req.method === "POST" && !token) {
    const form = await req.formData().catch(() => null);
    token = String(form?.get("token") ?? "");
  }
  const validShape =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token);

  if (req.method === "GET") {
    if (!validShape) return donePage();
    return page(
      `<h1 style="color:#1a365d; font-size:20px;">Unsubscribe from job alerts?</h1><p style="color:#6b7280;">Confirm to stop receiving M-Ploy job alert emails.</p><form method="POST"><input type="hidden" name="token" value="${token}"><button type="submit" style="background:#2563eb; color:#fff; border:0; padding:12px 24px; border-radius:8px; font-weight:600; cursor:pointer;">Unsubscribe</button></form>`,
    );
  }
  if (req.method !== "POST") return donePage();

  const ip = clientIp(req);
  if (limiter.retryAfterMs(ip) > 0) return donePage();
  limiter.recordFailure(ip); // every POST counts toward the abuse cap

  if (validShape) {
    try {
      const admin = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      // Rotate the token as well so the used link cannot be replayed.
      await admin
        .from("newsletter_subscribers")
        .update({
          unsubscribed_at: new Date().toISOString(),
          unsubscribe_token: crypto.randomUUID(),
        })
        .eq("unsubscribe_token", token)
        .is("unsubscribed_at", null);
    } catch (err) {
      console.error(
        "newsletter-unsubscribe error:",
        err instanceof Error ? err.message : err,
      );
    }
  }
  return donePage();
});
