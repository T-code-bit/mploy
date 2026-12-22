import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import {
  darajaCorsHeaders,
  darajaJson,
  getDarajaConfig,
  queryDarajaStkStatus,
} from "../_shared/daraja.ts";

// POST { checkoutRequestId } — poll the state of the caller's own STK
// payment. The database row (updated by mpesa-callback) is the source of
// truth; Daraja query settles a still-pending row whose callback may
// have been lost. ResultCode 4999 ("still under processing") is never
// terminal. If Daraja confirms success but no callback (receipt code)
// lands within a grace window, we reconcile via the same RPC with a
// null receipt so a paid customer is not left locked out; a late
// callback backfills the receipt code (see mpesa-callback).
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
      .select("status, result_code, tier, amount_kes, mpesa_receipt, result_desc, created_at, completed_at, phone, email, account_reference")
      .eq("checkout_request_id", checkoutRequestId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!payment) return darajaJson({ error: "Payment not found" }, 404);

    if (payment.status === "failed" && Number(payment.result_code) === 4999) {
      await supabase.from("mpesa_payments")
        .update({ status: "pending", result_code: null, completed_at: null })
        .eq("checkout_request_id", checkoutRequestId).eq("status", "failed");
      payment.status = "pending";
    }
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

    // Ask Daraja directly; 4999/processing never settles the row.
    try {
      const verified = await queryDarajaStkStatus(config, checkoutRequestId);
      if (!verified.processing && verified.resultCode !== null && verified.resultCode !== 4999) {
        if (verified.resultCode === 0) {
          const ageMs = Date.now() - new Date(payment.created_at).getTime();
          if (ageMs > 45_000) {
            const { error } = await supabase.rpc("apply_mpesa_payment_success", {
              p_checkout_request_id: checkoutRequestId,
              p_mpesa_receipt: payment.mpesa_receipt || null,
              p_amount_kes: payment.amount_kes,
              p_phone: payment.phone,
              p_raw_callback: { reconciled_via_stk_query: true },
            });
            if (!error) {
              return darajaJson({
                status: "success", tier: payment.tier,
                amountKes: payment.amount_kes, receipt: payment.mpesa_receipt,
                phone: payment.phone, email: payment.email,
                accountReference: payment.account_reference,
                completedAt: new Date().toISOString(),
              });
            }
          }
        } else {
          const status = verified.resultCode === 1032 ? "cancelled"
            : verified.resultCode === 1037 ? "timeout" : "failed";
          await supabase.from("mpesa_payments")
            .update({ status, result_code: verified.resultCode,
              result_desc: verified.resultDesc, completed_at: new Date().toISOString() })
            .eq("checkout_request_id", checkoutRequestId).eq("status", "pending");
          return darajaJson({ status, tier: payment.tier, message: verified.resultDesc });
        }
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
