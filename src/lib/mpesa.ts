// M-Pesa Daraja STK Push helpers (client-safe: no secrets here, ever).
// The Daraja consumer key/secret/passkey live only as Supabase Edge
// Function secrets; the browser only sends a phone number + tier.

export const MPESA_TIER_AMOUNTS_KES = {
  basic: 999,
  premium: 1999,
} as const;

export type MpesaTier = keyof typeof MPESA_TIER_AMOUNTS_KES;

/** One-time CV build pack: KES 10 grants up to 10 CV builds. */
export const MPESA_CV_EXPORT_AMOUNT_KES = 10;
export const CV_BUILD_LIMIT = 10;
/** AI revamp of an uploaded CV: KES 5 per revamp. */
export const MPESA_CV_REVAMP_AMOUNT_KES = 5;

/**
 * Normalize a Kenyan mobile number to Daraja format: 2547XXXXXXXX or
 * 2541XXXXXXXX (12 digits). Accepts 07…, 01…, 254…, +254…, with spaces,
 * dashes or parentheses. Returns null for anything else.
 */
export function normalizeKenyanPhone(input: string): string | null {
  const digits = String(input || "").replace(/[^\d]/g, "");
  let national: string | null = null;
  if (/^254[17]\d{8}$/.test(digits)) national = digits.slice(3);
  else if (/^0[17]\d{8}$/.test(digits)) national = digits.slice(1);
  else if (/^[17]\d{8}$/.test(digits)) national = digits;
  if (!national) return null;
  return `254${national}`;
}

export function isValidKenyanPhone(input: string): boolean {
  return normalizeKenyanPhone(input) !== null;
}

/** Display form: 0712 345 678 */
export function formatKenyanPhone(input: string): string {
  const normalized = normalizeKenyanPhone(input);
  if (!normalized) return input;
  const local = `0${normalized.slice(3)}`;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}
