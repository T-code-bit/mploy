// Payment receipts for M-Pesa purchases (CV export + subscriptions).
// Receipt data comes from the user's own mpesa_payments rows (RLS:
// own-read only) or the mpesa-stk-query response. No secrets here —
// the Till number is public (customers pay to it).

import { formatKenyanPhone, normalizeKenyanPhone } from "@/lib/mpesa";

export const MPESA_TILL_NUMBER = "6466361";
export const RECEIPT_BRAND = "M-Ploy";
export const RECEIPT_SITE = "go-mploy.com";

export type ReceiptProduct = "basic" | "premium" | "cv_export" | "cv_revamp";

export interface PaymentReceipt {
  product: ReceiptProduct | string;
  amountKes: number;
  /** M-Pesa confirmation code, e.g. TLK7X2ABC1 */
  mpesaReceipt: string;
  phone: string;
  /** ISO timestamp of completion */
  completedAt: string;
  email?: string | null;
  accountReference?: string | null;
}

export function receiptProductLabel(product: string): string {
  switch (product) {
    case "basic":
      return "Basic Plan — 1 month";
    case "premium":
      return "Premium Plan — 1 month";
    case "cv_export":
      return "CV Builder — 10 builds";
    case "cv_revamp":
      return "AI CV Revamp";
    default:
      return "M-Ploy Payment";
  }
}

/** 0712 *** 678 — never print a full payer number on a receipt. */
export function maskPhone(input: string): string {
  const normalized = normalizeKenyanPhone(input || "");
  if (!normalized) return "—";
  const local = `0${normalized.slice(3)}`;
  return `${local.slice(0, 4)} *** ${local.slice(7)}`;
}

export function formatReceiptDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d) + " EAT";
}

export function receiptFileName(r: PaymentReceipt): string {
  const code = (r.mpesaReceipt || "receipt").replace(/[^A-Za-z0-9-]/g, "");
  return `M-Ploy-Receipt-${code}.pdf`;
}

/** Rows shown on the receipt, in order. Shared by PDF + UI preview. */
export function receiptRows(r: PaymentReceipt): [string, string][] {
  const rows: [string, string][] = [
    ["Product", receiptProductLabel(r.product)],
    ["Amount paid", `KES ${r.amountKes.toLocaleString()}`],
    ["M-Pesa receipt", r.mpesaReceipt || "—"],
    ["Paid to", `M-Ploy Till ${MPESA_TILL_NUMBER}`],
    ["Payer phone", maskPhone(r.phone)],
    ["Date", formatReceiptDate(r.completedAt)],
    ["Status", "Paid ✓"],
  ];
  if (r.email) rows.splice(5, 0, ["Account", r.email]);
  return rows;
}

/**
 * Premium branded receipt PDF (A5-ish portrait), generated client-side
 * with jsPDF (lazy-loaded so it never weighs down first paint).
 */
export async function downloadReceiptPdf(r: PaymentReceipt): Promise<void> {
  const { default: JsPDF } = await import("jspdf");
  const doc = new JsPDF({ unit: "mm", format: [105, 170] });
  const W = 105;

  // Hero header — deep navy-teal gradient bands + gold accent rule.
  doc.setFillColor(8, 24, 32);
  doc.rect(0, 0, W, 42, "F");
  doc.setFillColor(13, 74, 62);
  doc.rect(0, 30, W, 12, "F");
  doc.setFillColor(245, 166, 35);
  doc.rect(0, 42, W, 1.6, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text("M-Ploy", 10, 17);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(190, 220, 210);
  doc.text("Stop Searching. Start Getting Hired.", 10, 23.5);
  doc.setFontSize(8);
  doc.text(RECEIPT_SITE, 10, 37.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text("PAYMENT RECEIPT", W - 10, 17, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(190, 220, 210);
  doc.text("Lipa na M-Pesa", W - 10, 23.5, { align: "right" });

  // Amount hero.
  doc.setTextColor(120, 130, 140);
  doc.setFontSize(9);
  doc.text("AMOUNT PAID", W / 2, 56, { align: "center" });
  doc.setTextColor(10, 40, 36);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.text(`KES ${r.amountKes.toLocaleString()}`, W / 2, 67, { align: "center" });
  doc.setFontSize(11);
  doc.setTextColor(13, 110, 88);
  doc.text(receiptProductLabel(r.product), W / 2, 74.5, { align: "center" });

  // Paid stamp.
  doc.setDrawColor(13, 150, 100);
  doc.setLineWidth(0.7);
  doc.roundedRect(W / 2 - 16, 79, 32, 9, 2, 2, "S");
  doc.setTextColor(13, 150, 100);
  doc.setFontSize(11);
  doc.text("PAID ✓", W / 2, 85.2, { align: "center" });

  // Detail rows with dotted leaders.
  let y = 98;
  doc.setFontSize(9.5);
  for (const [label, value] of receiptRows(r).slice(2)) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(120, 130, 140);
    doc.text(label, 10, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(25, 35, 45);
    doc.text(value, W - 10, y, { align: "right" });
    doc.setDrawColor(225, 232, 235);
    doc.setLineWidth(0.25);
    doc.line(10, y + 2.2, W - 10, y + 2.2);
    y += 8.5;
  }

  // Footer.
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(130, 140, 150);
  doc.text("Thank you for choosing M-Ploy.", W / 2, y + 4, { align: "center" });
  doc.text(
    `Verify this payment with M-Pesa receipt ${r.mpesaReceipt || ""} · ${RECEIPT_SITE}`,
    W / 2,
    y + 9,
    { align: "center" },
  );
  doc.setFillColor(245, 166, 35);
  doc.rect(0, 168.4, W, 1.6, "F");

  doc.save(receiptFileName(r));
}

export { formatKenyanPhone };
