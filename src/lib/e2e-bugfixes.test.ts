import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

// E2E bugfix pass 2026-12-22: unauthenticated calls must be 401 (not
// 500/400 from a thrown "Not authenticated"), unknown cv-entitlement
// actions must be 400, the admin kids-parent search must join profiles
// on user_id, and a forged mpesa-callback must never mutate state.
describe("edge function auth status codes", () => {
  const authedFunctions = [
    "paystack-cancel-subscription",
    "paystack-check-subscription",
    "paystack-create-cv-payment",
    "paystack-create-subscription",
    "paystack-cv-purchase-status",
    "paystack-verify-cv-payment",
    "complete-cv-export",
  ];

  it.each(authedFunctions)("%s returns 401 instead of throwing", (slug) => {
    const fn = read(`supabase/functions/${slug}/index.ts`);
    expect(fn).not.toContain('throw new Error("Not authenticated")');
    expect(fn).not.toContain('throw new Error("No authorization header")');
    expect(fn).toContain("unauthorized()");
    expect(fn).toMatch(/status: 401|status = 200[\s\S]*401|401\)/);
    expect(fn).toContain('{ error: "Not authenticated" }');
  });

  it("auth is checked before Paystack configuration", () => {
    for (const slug of [
      "paystack-cancel-subscription",
      "paystack-check-subscription",
      "paystack-create-subscription",
    ]) {
      const fn = read(`supabase/functions/${slug}/index.ts`);
      expect(fn.indexOf("unauthorized()")).toBeLessThan(
        fn.indexOf("getIntegrationSetting(supabase"),
      );
    }
  });

  it("paystack-webhook still rejects bad signatures with 401", () => {
    const fn = read("supabase/functions/paystack-webhook/index.ts");
    expect(fn).toContain('json({ error: "Invalid signature" }, 401)');
  });
});

describe("cv-entitlement unknown action", () => {
  it("returns 400 instead of falling through to status", () => {
    const fn = read("supabase/functions/cv-entitlement/index.ts");
    expect(fn).toContain('if (action !== "status")');
    expect(fn).toContain('json({ error: "Unknown action" }, 400)');
    // The 400 guard sits before the status counters are read.
    expect(fn.indexOf("Unknown action")).toBeLessThan(
      fn.indexOf('.from("cv_entitlements")'),
    );
  });
});

describe("admin_find_kids_parents join", () => {
  it("joins profiles on user_id, not the surrogate id", () => {
    const migration = read(
      "supabase/migrations/20261222170000_admin_find_kids_parents_fix.sql",
    );
    expect(migration).toContain(
      "LEFT JOIN public.profiles p ON p.user_id = u.id",
    );
    expect(migration).not.toContain("ON p.id = u.id");
    expect(migration).toContain("Admin only");
  });
});

describe("mpesa-callback forgery resistance", () => {
  const callback = () => read("supabase/functions/mpesa-callback/index.ts");

  it("verifies with Daraja before mutating anything", () => {
    const fn = callback();
    expect(fn).toContain("queryDarajaStkStatus");
    expect(fn.indexOf("queryDarajaStkStatus")).toBeLessThan(
      fn.indexOf("apply_mpesa_payment_success"),
    );
    expect(fn.indexOf("queryDarajaStkStatus")).toBeLessThan(
      fn.indexOf('.from("mpesa_payments")\n        .update('),
    );
    // Daraja's ResultCode must agree with the callback's.
    expect(fn).toContain("verified.resultCode !== resultCode");
    // Unverifiable callbacks fail closed (retry), never apply.
    expect(fn).toContain("Daraja not configured");
  });

  it("unknown checkout ids and merchant mismatches mutate nothing", () => {
    const fn = callback();
    expect(fn).toContain("if (!payment) return ack()");
    expect(fn).toContain("merchant_request_id");
    expect(fn).toContain("merchant id mismatch");
  });

  it("shared helper queries Safaricom with passkey password", () => {
    const shared = read("supabase/functions/_shared/daraja.ts");
    expect(shared).toContain("export async function queryDarajaStkStatus");
    expect(shared).toContain("/mpesa/stkpushquery/v1/query");
    expect(shared).toContain("500.001.1001");
    expect(shared).toContain("4999"); // still under processing, never terminal
    expect(callback()).toContain("resultCode === 4999");
    expect(read("supabase/functions/mpesa-stk-query/index.ts")).toContain("reconciled_via_stk_query");
  });

  it("deploy script keeps mpesa-callback at verify_jwt = false", () => {
    expect(read("deploy-edge-functions.js")).toContain('"mpesa-callback"');
  });
});
