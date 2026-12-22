import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import {
  darajaCorsHeaders,
  darajaJson,
  darajaPassword,
  darajaTimestamp,
  getDarajaAccessToken,
  getDarajaConfig,
} from "../_shared/daraja.ts";

// POST { checkoutRequestId } — poll the state of the caller's own STK
// payment. The database row (updated by mpesa-callback) is the source of
// truth; Daraja query is only used to settle a still-pending row whose
// callback may have been lost. A query "success" alone never activates a
// tier: activation needs the callback receipt (apply_mpesa_payment_success).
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
    if (userErr || !user) return darajaJson({ error: "Not authenticated" }, 401);

    const body = await req.json().catch(() => ({}));
    const checkoutRequestId = String(body.checkoutRequestId || "");
    if (!checkoutRequestId) return darajaJson({ error: "Missing checkoutRequestId" }, 400);

    const { data: payment } = await supabase
      .from("mpesa_payments")
      .select("status, tier, amount_kes, mpesa_receipt, result_desc, created_at, completed_at, phone, email, account_reference")
      .eq("checkout_request_id", checkoutRequestId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!payment) return darajaJson({ error: "Payment not found" }, 404);

    if (payment.status !== "pending") {
      return darajaJson({
        status: payment.status,
        tier: payment.tier,
        amountKes: payment.amount_kes,
        receipt: payment.mpesa_receipt,
        phone: payment.phone,
        email: payment.email,
        accountReference: payment.account_reference,
        completedAt: payment.completed_at || payment.created_at,
        message: payment.result_desc,
      });
    }

    const config = getDarajaConfig();
    if (!config) {
      return darajaJson({ configured: false, status: "pending_setup" });
    }

    // Ask Daraja; only terminal failure codes settle the row here.
    try {
      const token = await getDarajaAccessToken(config);
      const timestamp = darajaTimestamp();
      const queryRes = await fetch(`${config.baseUrl}/mpesa/stkpushquery/v1/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          BusinessShortCode: config.shortcode,
          Password: darajaPassword(config, timestamp),
          Timestamp: timestamp,
          CheckoutRequestID: checkoutRequestId,
        }),
      });
      const queryJson = await queryRes.json().catch(() => ({}));
      const resultCode = Number(queryJson.ResultCode);
      if (queryRes.ok && [1032, 1037].includes(resultCode)) {
        const status = resultCode === 1032 ? "cancelled" : "timeout";
        await supabase
          .from("mpesa_payments")
          .update({
            status,
            result_code: resultCode,
            result_desc: String(queryJson.ResultDesc || ""),
            completed_at: new Date().toISOString(),
          })
          .eq("checkout_request_id", checkoutRequestId)
          .eq("status", "pending");
        return darajaJson({ status, tier: payment.tier, message: queryJson.ResultDesc });
      }
    } catch {
      // Query failure is not payment failure; keep polling the row.
    }

    return darajaJson({
      status: "pending",
      tier: payment.tier,
      amountKes: payment.amount_kes,
      message: "Waiting for M-Pesa confirmation…",
    });
  } catch (err) {
    console.error("mpesa-stk-query error:", err instanceof Error ? err.message : String(err));
    return darajaJson({ error: "Could not check M-Pesa payment" }, 500);
  }
});
