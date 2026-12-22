import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  MPESA_TILL_NUMBER,
  maskPhone,
  receiptFileName,
  receiptProductLabel,
  receiptRows,
} from "./receipt";

const sample = {
  product: "cv_export",
  amountKes: 10,
  mpesaReceipt: "TLK7X2ABC1",
  phone: "254712345678",
  completedAt: "2026-12-22T11:12:00.000Z",
  email: "user@example.com",
};

describe("payment receipts", () => {
  it("labels products", () => {
    expect(receiptProductLabel("cv_export")).toContain("CV");
    expect(receiptProductLabel("basic")).toContain("Basic");
    expect(receiptProductLabel("premium")).toContain("Premium");
  });

  it("masks payer phone, never full number", () => {
    expect(maskPhone("254712345678")).toBe("0712 *** 678");
    expect(maskPhone("0712345678")).not.toContain("345");
  });

  it("receipt rows carry amount, code, till, masked phone, date", () => {
    const rows = Object.fromEntries(receiptRows(sample));
    expect(rows["Amount paid"]).toBe("KES 10");
    expect(rows["M-Pesa receipt"]).toBe("TLK7X2ABC1");
    expect(rows["Paid to"]).toContain(MPESA_TILL_NUMBER);
    expect(rows["Payer phone"]).toBe("0712 *** 678");
    expect(rows["Date"]).toContain("2026");
    expect(rows["Status"]).toContain("Paid");
  });

  it("filename uses receipt code", () => {
    expect(receiptFileName(sample)).toBe("M-Ploy-Receipt-TLK7X2ABC1.pdf");
  });

  it("premium dialog + history are wired in pricing, CV and profile", () => {
    const pricing = readFileSync("src/components/landing/PricingSection.tsx", "utf8");
    const cv = readFileSync("src/pages/CVBuilder.tsx", "utf8");
    const profile = readFileSync("src/pages/Profile.tsx", "utf8");
    const dialog = readFileSync("src/components/payment/MpesaPaymentDialog.tsx", "utf8");
    expect(pricing).toContain("/checkout?product=");
    expect(readFileSync("src/pages/Checkout.tsx", "utf8")).toContain("MpesaPaymentDialog");
    expect(cv).toContain("MpesaPaymentDialog");
    expect(profile).toContain("PaymentReceipts");
    expect(dialog).toContain("Download receipt (PDF)");
    expect(dialog).toContain("bg-hero");
  });
});

describe("CV entitlements + revamp", () => {
  it("migration grants 10 builds, backfills payers, revamp credit", () => {
    const m = readFileSync("supabase/migrations/20261222150000_cv_entitlements.sql", "utf8");
    expect(m).toContain("grant_cv_builds(payment.user_id, 10)");
    expect(m).toContain("grant_cv_revamp(payment.user_id, 1)");
    expect(m).toContain("cv_export_purchases");
    expect(m).toContain("'cv_revamp'");
  });
  it("revamp preview free, KES 5 at download", () => {
    const revamp = readFileSync("supabase/functions/cv-revamp/index.ts", "utf8");
    expect(revamp).toContain("Preview is FREE");
    expect(revamp).not.toContain("consume_cv_revamp");
    const cv = readFileSync("src/pages/CVBuilder.tsx", "utf8");
    expect(cv).toContain("free preview");
    expect(cv).toContain("Download revamped CV — KES 5");
    expect(cv).toContain("buildsRemaining");
    const daraja = readFileSync("supabase/functions/_shared/daraja.ts", "utf8");
    expect(daraja).toContain("cv_revamp: 5");
  });
});
