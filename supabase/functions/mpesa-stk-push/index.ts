import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import {
  darajaCorsHeaders,
  darajaJson,
  darajaPassword,
  darajaTimestamp,
  getDarajaAccessToken,
  getDarajaConfig,
  MPESA_PROMPT_LABELS,
  MPESA_TIER_AMOUNTS_KES,
  normalizeKenyanPhone,
} from "../_shared/daraja.ts";

// POST { tier: "basic" | "premium" | "cv_export", phone: "07…" }
// (product: "cv_export" is accepted as an alias for tier.)
// Sends an M-Pesa STK Push (Lipa na M-Pesa, Till / Buy Goods) for one
// month of the tier, or KES 10 for one CV export unlock. Activation happens only in mpesa-callback after
// Safaricom confirms. Until Daraja secrets are set this returns an
// honest { configured: false, status: "pending_setup" } and charges
// nothing.
serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: darajaCorsHeaders });
  if (req.method !== "POST") return darajaJson({ error: "Method not allowed" }, 405);

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return darajaJson({ error: "Not authenticated" }, 401);
    const { data: userData, error: userErr } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );
    const user = userData.user;
    if (userErr || !user?.email) return darajaJson({ error: "Not authenticated" }, 401);

    const body = await req.json().catch(() => ({}));
    const tier = String(body.tier || body.product || "");
    const amount = MPESA_TIER_AMOUNTS_KES[tier];
    if (!amount) return darajaJson({ error: "Invalid tier or product" }, 400);

    const phone = normalizeKenyanPhone(body.phone);
    if (!phone) {
      return darajaJson(
        { error: "Enter a valid Safaricom number, e.g. 0712 345 678" },
        400,
      );
    }

    const config = getDarajaConfig();
    if (!config) {
      return darajaJson({
        configured: false,
        status: "pending_setup",
        message:
          "M-Pesa STK Push is being set up. Please use Paystack checkout for now — M-Pesa is available there too.",
      });
    }

    // Throttle: one pending STK per user per minute, so a double-tap or
    // retry cannot spam PIN prompts to the same phone.
    const { data: recent } = await supabase
      .from("mpesa_payments")
      .select("checkout_request_id, created_at")
      .eq("user_id", user.id)
      .eq("tier", tier)
      .eq("status", "pending")
      .gte("created_at", new Date(Date.now() - 60_000).toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (recent?.checkout_request_id) {
      return darajaJson({
        configured: true,
        status: "pending",
        checkoutRequestId: recent.checkout_request_id,
        message: "An M-Pesa prompt was just sent. Check your phone and enter your PIN.",
      });
    }

    const accountReference = tier === "cv_export"
      ? `MPLOY-CV-${user.id.slice(0, 8)}`
      : `MPLOY-${tier.toUpperCase()}-${user.id.slice(0, 8)}`;
    const { data: payment, error: insertError } = await supabase
      .from("mpesa_payments")
      .insert({
        user_id: user.id,
        email: user.email,
        phone,
        tier,
        amount_kes: amount,
        status: "pending",
        account_reference: accountReference,
      })
      .select("id")
      .single();
    if (insertError) throw insertError;

    const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
    const callbackUrl = config.callbackUrl || `${supabaseUrl}/functions/v1/mpesa-callback`;
    const timestamp = darajaTimestamp();

    try {
      const token = await getDarajaAccessToken(config);
      const stkRes = await fetch(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          BusinessShortCode: config.shortcode,
          Password: darajaPassword(config, timestamp),
          Timestamp: timestamp,
          // Production Till / Buy Goods; PartyB is the Till number the
          // money lands in. The Daraja sandbox test shortcode (174379) is
          // a PayBill and rejects CustomerBuyGoodsOnline, so sandbox uses
          // CustomerPayBillOnline.
          TransactionType: config.sandbox
            ? "CustomerPayBillOnline"
            : "CustomerBuyGoodsOnline",
          Amount: amount,
          PartyA: phone,
          PartyB: config.tillNumber,
          PhoneNumber: phone,
          CallBackURL: callbackUrl,
          // Customer-visible prompt labels (Daraja caps: reference
          // 12 chars, desc 13). The payee name itself is the Till's
          // Safaricom-registered name and cannot be set from code.
          AccountReference: MPESA_PROMPT_LABELS[tier].accountReference,
          TransactionDesc: MPESA_PROMPT_LABELS[tier].transactionDesc,
        }),
      });
      const stkJson = await stkRes.json().catch(() => ({}));
      if (!stkRes.ok || String(stkJson.ResponseCode) !== "0" || !stkJson.CheckoutRequestID) {
        await supabase
          .from("mpesa_payments")
          .update({
            status: "failed",
            result_desc: String(stkJson.errorMessage || stkJson.ResponseDescription || "STK push rejected"),
            completed_at: new Date().toISOString(),
          })
          .eq("id", payment.id);
        return darajaJson(
          { error: "M-Pesa could not send the prompt. Check the number and try again." },
          502,
        );
      }

      await supabase
        .from("mpesa_payments")
        .update({
          merchant_request_id: String(stkJson.MerchantRequestID || ""),
          checkout_request_id: String(stkJson.CheckoutRequestID),
        })
        .eq("id", payment.id);

      return darajaJson({
        configured: true,
        status: "pending",
        checkoutRequestId: String(stkJson.CheckoutRequestID),
        amountKes: amount,
        message: "Check your phone and enter your M-Pesa PIN to complete payment.",
      });
    } catch (err) {
      await supabase
        .from("mpesa_payments")
        .update({ status: "failed", completed_at: new Date().toISOString() })
        .eq("id", payment.id);
      throw err;
    }
  } catch (err) {
    console.error("mpesa-stk-push error:", err instanceof Error ? err.message : String(err));
    return darajaJson({ error: "M-Pesa checkout is unavailable right now" }, 500);
  }
});
