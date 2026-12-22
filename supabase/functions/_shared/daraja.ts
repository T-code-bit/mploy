// Safaricom Daraja (M-Pesa) STK Push shared helpers.
//
// Secrets come ONLY from Edge Function environment variables, set by the
// operator (see DARAJA_SETUP.md in the repo root):
//   DARAJA_CONSUMER_KEY, DARAJA_CONSUMER_SECRET, DARAJA_PASSKEY,
//   DARAJA_SHORTCODE (Till / Buy Goods shortcode),
//   DARAJA_TILL_NUMBER (optional; defaults to DARAJA_SHORTCODE),
//   DARAJA_ENV ("production" default, or "sandbox"),
//   DARAJA_CALLBACK_URL (optional override).
// Until they are set, isDarajaConfigured() is false and callers must
// report an honest "pending setup" state instead of pretending to charge.

export const MPESA_TIER_AMOUNTS_KES: Record<string, number> = {
  basic: 999,
  premium: 1999,
  // One-off CV export unlock (not a subscription tier).
  cv_export: 10,
  // AI revamp of an uploaded CV (one credit).
  cv_revamp: 5,
};

// What the customer sees on the STK PIN prompt. Daraja caps
// AccountReference at 12 chars and TransactionDesc at 13, and the
// business name on the prompt comes from the Till's registered name
// at Safaricom (currently "Brian Olela") — code cannot override it.
// So the reference carries the M-Ploy brand + product instead:
// e.g. "Pay KES 10 to BRIAN OLELA, Account M-PLOY CV".
export const MPESA_PROMPT_LABELS: Record<
  string,
  { accountReference: string; transactionDesc: string }
> = {
  cv_export: { accountReference: "M-PLOY CV", transactionDesc: "CV Export" },
  cv_revamp: { accountReference: "M-PLOY RVM", transactionDesc: "CV Revamp" },
  basic: { accountReference: "M-PLOY BASIC", transactionDesc: "Basic 1 month" },
  premium: { accountReference: "M-PLOY PREM", transactionDesc: "Premium month" },
};

export interface DarajaConfig {
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  shortcode: string;
  tillNumber: string;
  sandbox: boolean;
  baseUrl: string;
  callbackUrl: string | null;
}

export function getDarajaConfig(): DarajaConfig | null {
  const consumerKey = Deno.env.get("DARAJA_CONSUMER_KEY") || "";
  const consumerSecret = Deno.env.get("DARAJA_CONSUMER_SECRET") || "";
  const passkey = Deno.env.get("DARAJA_PASSKEY") || "";
  const shortcode = (Deno.env.get("DARAJA_SHORTCODE") || "").trim();
  if (!consumerKey || !consumerSecret || !passkey || !/^\d{5,7}$/.test(shortcode)) {
    return null;
  }
  const tillNumber = (Deno.env.get("DARAJA_TILL_NUMBER") || shortcode).trim();
  const sandbox = (Deno.env.get("DARAJA_ENV") || "production").toLowerCase() === "sandbox";
  return {
    consumerKey,
    consumerSecret,
    passkey,
    shortcode,
    tillNumber,
    sandbox,
    baseUrl: sandbox ? "https://sandbox.safaricom.co.ke" : "https://api.safaricom.co.ke",
    callbackUrl: Deno.env.get("DARAJA_CALLBACK_URL") || null,
  };
}

export function isDarajaConfigured(): boolean {
  return getDarajaConfig() !== null;
}

/** Normalize to 2547XXXXXXXX / 2541XXXXXXXX, or null when invalid. */
export function normalizeKenyanPhone(input: unknown): string | null {
  const digits = String(input || "").replace(/[^\d]/g, "");
  let national: string | null = null;
  if (/^254[17]\d{8}$/.test(digits)) national = digits.slice(3);
  else if (/^0[17]\d{8}$/.test(digits)) national = digits.slice(1);
  else if (/^[17]\d{8}$/.test(digits)) national = digits;
  return national ? `254${national}` : null;
}

/** Daraja timestamp: YYYYMMDDHHmmss in East Africa Time (UTC+3). */
export function darajaTimestamp(now = new Date()): string {
  const eat = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${eat.getUTCFullYear()}${pad(eat.getUTCMonth() + 1)}${pad(eat.getUTCDate())}` +
    `${pad(eat.getUTCHours())}${pad(eat.getUTCMinutes())}${pad(eat.getUTCSeconds())}`
  );
}

/** STK password: base64(shortcode + passkey + timestamp). */
export function darajaPassword(config: DarajaConfig, timestamp: string): string {
  return btoa(`${config.shortcode}${config.passkey}${timestamp}`);
}

let cachedToken: { value: string; expiresAt: number } | null = null;

export async function getDarajaAccessToken(config: DarajaConfig): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }
  const basic = btoa(`${config.consumerKey}:${config.consumerSecret}`);
  const res = await fetch(
    `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${basic}` } },
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error("Daraja authentication failed");
  }
  const ttlSeconds = Number(json.expires_in || 3599);
  cachedToken = {
    value: String(json.access_token),
    expiresAt: Date.now() + ttlSeconds * 1000,
  };
  return cachedToken.value;
}

export const darajaCorsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export function darajaJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...darajaCorsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export interface DarajaStkQueryResult {
  /** Terminal ResultCode from Safaricom, or null while still processing. */
  resultCode: number | null;
  resultDesc: string;
  /** True when Daraja says the transaction is still being processed. */
  processing: boolean;
}

/**
 * Ask Safaricom (authenticated with our consumer key/secret + passkey
 * password) for the true state of an STK push. This is the only
 * trustworthy confirmation a payment happened: the mpesa-callback
 * endpoint itself is unauthenticated (Safaricom sends no JWT), and the
 * payer knows their own CheckoutRequestID, amount and phone, so a
 * callback payload alone can be forged by the payer. Throws on
 * transport/auth failure so callers can fail closed.
 */
export async function queryDarajaStkStatus(
  config: DarajaConfig,
  checkoutRequestId: string,
): Promise<DarajaStkQueryResult> {
  const token = await getDarajaAccessToken(config);
  const timestamp = darajaTimestamp();
  const res = await fetch(`${config.baseUrl}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: darajaPassword(config, timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  });
  const json = await res.json().catch(() => ({}));
  const resultDesc = String(json.ResultDesc || json.errorMessage || "");
  // Daraja returns HTTP 500 + errorCode 500.001.1001 while the customer
  // has not yet entered their PIN ("The transaction is being processed").
  const processing =
    String(json.errorCode || "") === "500.001.1001" ||
    Number(json.ResultCode) === 4999 ||
    /being processed|still under processing/i.test(resultDesc);
  if (processing) return { resultCode: null, resultDesc, processing: true };
  const resultCode =
    json.ResultCode === undefined || json.ResultCode === null || json.ResultCode === ""
      ? null
      : Number(json.ResultCode);
  if (!res.ok || resultCode === null || !Number.isFinite(resultCode)) {
    throw new Error(`Daraja STK query failed (${res.status})`);
  }
  return { resultCode, resultDesc, processing: false };
}
