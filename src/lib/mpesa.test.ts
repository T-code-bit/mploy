import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  MPESA_CV_EXPORT_AMOUNT_KES,
  MPESA_TIER_AMOUNTS_KES,
  formatKenyanPhone,
  isValidKenyanPhone,
  normalizeKenyanPhone,
} from "@/lib/mpesa";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("normalizeKenyanPhone", () => {
  it("accepts local, international and spaced forms", () => {
    for (const input of [
      "0712345678",
      "0712 345 678",
      "0712-345-678",
      "+254712345678",
      "254712345678",
      "712345678",
      "0110123456",
      "+254 110 123 456",
    ]) {
      expect(normalizeKenyanPhone(input)).toMatch(/^254[17]\d{8}$/);
    }
    expect(normalizeKenyanPhone("0712345678")).toBe("254712345678");
    expect(normalizeKenyanPhone("+254110123456")).toBe("254110123456");
  });

  it("rejects invalid numbers", () => {
    for (const input of ["", "12345", "071234567", "07123456789", "254212345678", "abcdefghij", "+15551234567"]) {
      expect(normalizeKenyanPhone(input)).toBeNull();
      expect(isValidKenyanPhone(input)).toBe(false);
    }
  });

  it("formats for display", () => {
    expect(formatKenyanPhone("254712345678")).toBe("0712 345 678");
  });
});

describe("M-Pesa tier amounts", () => {
  it("match the published KES prices", () => {
    expect(MPESA_TIER_AMOUNTS_KES.basic).toBe(999);
    expect(MPESA_TIER_AMOUNTS_KES.premium).toBe(1999);
  });
});

describe("Daraja scaffold guards", () => {
  it("edge functions exist with honest pending-setup state", () => {
    const push = read("supabase/functions/mpesa-stk-push/index.ts");
    expect(push).toContain("pending_setup");
    expect(push).toContain("CustomerBuyGoodsOnline");
    // Sandbox test shortcode is a PayBill and rejects BuyGoods.
    expect(push).toContain("CustomerPayBillOnline");
    expect(push).toContain("mpesa-callback");
    expect(read("supabase/functions/mpesa-stk-query/index.ts")).toContain("mpesa_payments");
  });

  it("callback activates only through the amount/phone-checked RPC", () => {
    const callback = read("supabase/functions/mpesa-callback/index.ts");
    expect(callback).toContain("apply_mpesa_payment_success");
    const migration = read("supabase/migrations/20261222140000_mpesa_daraja.sql");
    expect(migration).toContain("payment.amount_kes <> p_amount_kes");
    expect(migration).toContain("already_applied");
    expect(migration).toContain("REVOKE ALL ON public.mpesa_payments FROM PUBLIC, anon, authenticated");
  });

  it("callback is the only unauthenticated mpesa function", () => {
    const config = read("supabase/config.toml");
    expect(config).toMatch(/\[functions\.mpesa-callback\]\s*\n\s*verify_jwt = false/);
    expect(config).toMatch(/\[functions\.mpesa-stk-push\]\s*\n\s*verify_jwt = true/);
    expect(config).toMatch(/\[functions\.mpesa-stk-query\]\s*\n\s*verify_jwt = true/);
  });

  it("no Daraja secret values are committed; only env names", () => {
    for (const path of [
      "supabase/functions/_shared/daraja.ts",
      "supabase/functions/mpesa-stk-push/index.ts",
      "supabase/functions/mpesa-callback/index.ts",
      "supabase/functions/mpesa-stk-query/index.ts",
      "src/lib/mpesa.ts",
      "src/components/landing/PricingSection.tsx",
    ]) {
      const content = read(path);
      expect(content).not.toMatch(/DARAJA_(CONSUMER_KEY|CONSUMER_SECRET|PASSKEY)\s*=\s*["'][^"']+["']/);
    }
    const shared = read("supabase/functions/_shared/daraja.ts");
    for (const name of ["DARAJA_CONSUMER_KEY", "DARAJA_CONSUMER_SECRET", "DARAJA_PASSKEY", "DARAJA_SHORTCODE"]) {
      expect(shared).toContain(`Deno.env.get("${name}")`);
    }
  });

  it("Paystack check cannot downgrade an active M-Pesa-paid tier", () => {
    const check = read("supabase/functions/paystack-check-subscription/index.ts");
    expect(check).toContain("locally active");
    expect(check.indexOf("locally active")).toBeLessThan(check.indexOf("Look up Paystack customer"));
  });

  it("pricing UI offers M-Pesa alongside Paystack with honest copy", () => {
    const pricing = read("src/components/landing/PricingSection.tsx");
    expect(pricing).toContain("Pay with M-Pesa");
    expect(pricing).toContain("/checkout?product=");
    expect(read("src/pages/Checkout.tsx")).toContain("does not auto-renew");
    const dialog = read("src/components/payment/MpesaPaymentDialog.tsx");
    expect(dialog).toContain("mpesa-stk-push");
    expect(dialog).toContain("mpesa-stk-query");
  });
});

describe("M-Pesa CV export KES 10", () => {
  it("amount is 10 and callback unlocks CV without subscription", () => {
    expect(MPESA_CV_EXPORT_AMOUNT_KES).toBe(10);
    const shared = read("supabase/functions/_shared/daraja.ts");
    expect(shared).toContain("cv_export: 10");
    const push = read("supabase/functions/mpesa-stk-push/index.ts");
    expect(push).toContain('body.product');
    const migration = read("supabase/migrations/20261222143000_mpesa_cv_export.sql");
    expect(migration).toContain("'cv_export'");
    expect(migration).toContain("INSERT INTO public.cv_export_purchases");
    expect(migration.indexOf("cv_export")).toBeLessThan(migration.indexOf("paystack_subscribers"));
    const cv = read("src/pages/CVBuilder.tsx");
    expect(cv).toContain('product="cv_export"');
    expect(cv).toContain("Pay with M-Pesa — KES 10");
  });

  it("STK prompt labels carry M-Ploy brand within Daraja limits", () => {
    const shared = read("supabase/functions/_shared/daraja.ts");
    for (const label of ["M-PLOY CV", "M-PLOY BASIC", "M-PLOY PREM"]) {
      expect(label.length).toBeLessThanOrEqual(12);
      expect(shared).toContain(`"${label}"`);
    }
    for (const desc of ["CV Export", "Basic 1 month", "Premium month"]) {
      expect(desc.length).toBeLessThanOrEqual(13);
      expect(shared).toContain(`"${desc}"`);
    }
    const push = read("supabase/functions/mpesa-stk-push/index.ts");
    expect(push).toContain("MPESA_PROMPT_LABELS[tier].accountReference");
    expect(push).toContain("MPESA_PROMPT_LABELS[tier].transactionDesc");
  });
});

describe("M-Pesa is the default payment method everywhere", () => {
  it("pricing primary button goes to M-Pesa checkout; Paystack is small secondary", () => {
    const pricing = read("src/components/landing/PricingSection.tsx");
    expect(pricing).toContain("Pay with M-Pesa —");
    expect(pricing).toContain("Outside Kenya / card? Pay with Paystack");
    expect(pricing.indexOf("Pay with M-Pesa —")).toBeLessThan(pricing.indexOf("Outside Kenya / card?"));
  });
  it("CV download fallback defaults to M-Pesa checkout, not Paystack", () => {
    const cv = read("src/pages/CVBuilder.tsx");
    expect(cv).toContain('"/checkout?product=cv_export&return=/cv-builder"');
    expect(cv).not.toContain("Opening secure KES 10 Paystack checkout");
  });
  it("checkout labels M-Pesa Recommended and Paystack card/international", () => {
    const checkout = read("src/pages/Checkout.tsx");
    expect(checkout).toContain("Recommended");
    expect(checkout).toContain("Card / international (Paystack)");
  });
});
