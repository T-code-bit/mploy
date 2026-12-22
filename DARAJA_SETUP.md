# M-Ploy M-Pesa Daraja STK Push — Setup Guide for Brian

Status: **code is built and deployed in "pending setup" mode.** The
"Pay with M-Pesa" button is live on Pricing, but until the Daraja
secrets below are set it honestly tells users STK is being set up and
points them to Paystack (where M-Pesa already works). No one can be
charged until you finish this guide. Nothing here needs your M-Pesa PIN
— never share that, or the consumer secret/passkey, in chat or email.

## What was built

- `mpesa-stk-push` Edge Function — sends the PIN prompt to the user's
  phone for Basic KES 999 or Premium KES 1,999 (one month).
- `mpesa-callback` — Safaricom confirms payment here; the tier activates
  automatically for 30 days (renewing extends from the current expiry).
- `mpesa-stk-query` — the Pricing dialog polls this while waiting.
- `mpesa_payments` table — every attempt recorded (phone, tier, amount,
  status, M-Pesa receipt). Users see only their own; admins see all.
- M-Pesa payments do **not** auto-renew (Daraja STK is one-off). The UI
  says so plainly; Paystack remains the auto-recurring option.

Callback URL (already wired as the default):
`https://nlfokrpapmzgazcwfgcp.supabase.co/functions/v1/mpesa-callback`

## Step 1 — Daraja portal app (you, ~10 min)

1. Go to https://developer.safaricom.co.ke and log in / create an account
   with the business email.
2. **My Apps → Add a new app**. Name it e.g. `M-Ploy`. Select the
   **Lipa na M-Pesa Online (STK Push)** API product.
3. Open the app: copy the **Consumer Key** and **Consumer Secret**.
   (Sandbox keys work only with `DARAJA_ENV=sandbox` and test shortcode
   174379; for real Till payments you need the production app — Daraja
   "Go Live" asks for your Till/shortcode details and business documents.)

## Step 2 — Till shortcode + passkey (you)

You need three numbers from Safaricom / your Till onboarding:

- **Till number** — the Buy Goods till customers pay to.
- **Head-office / store shortcode** — Daraja sends this as
  `BusinessShortCode`. For many Tills it is the same as the Till number;
  Safaricom's Lipa na M-Pesa onboarding email states it.
- **Lipa na M-Pesa passkey** — issued with the shortcode (in the
  onboarding email / Daraja Go Live approval). Not your PIN.

If shortcode and Till are the same number, set only `DARAJA_SHORTCODE`.
If they differ, set both (shortcode = head office, till = where money lands).

## Step 3 — Set the secrets (never in chat/repo)

Supabase Dashboard → project `nlfokrpapmzgazcwfgcp` → Edge Functions →
Secrets, add:

| Name | Value |
|---|---|
| `DARAJA_CONSUMER_KEY` | from Step 1 |
| `DARAJA_CONSUMER_SECRET` | from Step 1 |
| `DARAJA_PASSKEY` | from Step 2 |
| `DARAJA_SHORTCODE` | Till / head-office shortcode |
| `DARAJA_TILL_NUMBER` | only if different from shortcode |
| `DARAJA_ENV` | `production` (or `sandbox` for testing) |

`DARAJA_CALLBACK_URL` is optional — the default already points at
`mpesa-callback`. Secrets take effect on the next function invocation;
no redeploy needed.

## Step 4 — Test with a real small payment

1. Log in at go-mploy.com → Pricing → **Pay with M-Pesa** on Basic.
2. Enter your Safaricom number → STK prompt arrives → enter PIN.
3. Dialog should flip to "Payment confirmed (receipt …)" and your plan
   becomes Basic for 30 days. Check the Till statement shows KES 999.
4. If it stays "waiting": Safaricom could not reach the callback —
   check Supabase Edge Function logs for `mpesa-callback`, and confirm
   the secrets (especially passkey/shortcode pairing) are correct.
   Wrong passkey/shortcode = STK prompt never arrives or Daraja rejects.

Sandbox first if you prefer: `DARAJA_ENV=sandbox`, shortcode `174379`,
sandbox passkey from the Daraja docs, test number `254708374149`.

## Money / reconciliation notes

- Every successful payment stores the M-Pesa receipt in `mpesa_payments`
  — reconcile against your Till statement by receipt code.
- Refunds are manual from the Till; then set the user's tier back in
  Admin if needed.
- Duplicate Safaricom callbacks cannot double-extend a subscription
  (idempotent RPC, amount + phone must match the original request).

## Prompt display name

The payee name on the STK PIN prompt (e.g. "Pay KES 10 to BRIAN
OLELA") is the Till's registered name at Safaricom — Daraja code
cannot change it. The prompt's account reference is set in code to
`M-PLOY CV` / `M-PLOY BASIC` / `M-PLOY PREM` (Daraja caps it at 12
chars) so customers still see the brand and product. To make the
prompt itself say "M-Ploy Platform", ask Safaricom (Lipa na M-Pesa
support / your Till agent) to change the Till's registered/display
name to "M-Ploy Platform" — that is a Safaricom-side change, after
which prompts and receipts update automatically with no code change.
