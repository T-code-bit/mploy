import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import {
  darajaJson,
  getDarajaConfig,
  normalizeKenyanPhone,
  queryDarajaStkStatus,
} from "../_shared/daraja.ts";

// Safaricom Daraja STK callback (verify_jwt = false; Safaricom cannot
// send a Supabase JWT). The callback payload alone is NOT proof of
// payment: the payer is handed their CheckoutRequestID by
// mpesa-stk-push and knows the amount and phone, so anyone could POST
// a forged "success" callback for their own pending payment and
// self-activate a paid tier. Trust therefore comes from asking
// Safaricom directly (authenticated STK query, queryDarajaStkStatus)
// and only mutating when Daraja's own ResultCode agrees with the
// callback, on top of the CheckoutRequestID + MerchantRequestID +
// exact amount + exact phone match against the pending mpesa_payments
// row (amount/phone enforced inside apply_mpesa_payment_success).
// Empty, unknown, mismatched or forged callbacks mutate nothing.
// Always acknowledge with ResultCode 0 so Safaricom does not retry a
// callback we have already recorded; return 500 only when we could
// not verify yet (Daraja unreachable / still processing) so the real
// callback is retried instead of being dropped.
serve(async (req) => {
  if (req.method !== "POST") return darajaJson({ error: "Method not allowed" }, 405);

  const ack = () => darajaJson({ ResultCode: 0, ResultDesc: "Accepted" });
  const retry = () => darajaJson({ ResultCode: 1, ResultDesc: "Retry" }, 500);

  try {
    const payload = await req.json().catch(() => null);
    const callback = payload?.Body?.stkCallback;
    if (!callback?.CheckoutRequestID) return ack();

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    const checkoutRequestId = String(callback.CheckoutRequestID);
    const merchantRequestId = String(callback.MerchantRequestID || "");
    const resultCode = Number(callback.ResultCode);
    const resultDesc = String(callback.ResultDesc || "");
    if (!Number.isFinite(resultCode)) return ack();

    const { data: payment } = await supabase
      .from("mpesa_payments")
      .select("status, result_code, merchant_request_id, mpesa_receipt, amount_kes, phone")
      .eq("checkout_request_id", checkoutRequestId)
      .maybeSingle();
    // Unknown checkout id (empty/forged probe): mutate nothing.
    if (!payment) return ack();
    // Duplicate callback for a settled success with receipt: applied.
    // Success without receipt (reconciled via STK query after a lost
    // callback) falls through so this late callback backfills the code.
    if (payment.status === "success" && payment.mpesa_receipt) return ack();
    if (resultCode === 4999) return ack(); // still processing, not terminal
    // MerchantRequestID is never returned to the payer; a callback that
    // cannot present the one Safaricom issued for this row is forged.
    if (
      payment.merchant_request_id &&
      merchantRequestId !== payment.merchant_request_id
    ) {
      console.warn("mpesa-callback merchant id mismatch", checkoutRequestId);
      return ack();
    }
    if (payment.status === "failed" && Number(payment.result_code) === 4999) {
      await supabase.from("mpesa_payments")
        .update({ status: "pending", result_code: null, completed_at: null })
        .eq("checkout_request_id", checkoutRequestId).eq("status", "failed");
      payment.status = "pending";
    }
    if (payment.status !== "pending" && payment.status !== "success") return ack();

    // Verify with Safaricom before any mutation. Without Daraja
    // credentials we cannot verify, so fail closed and ask for a retry
    // rather than trusting the payload.
    const config = getDarajaConfig();
    if (!config) {
      console.error("mpesa-callback cannot verify: Daraja not configured");
      return retry();
    }
    let verified;
    try {
      verified = await queryDarajaStkStatus(config, checkoutRequestId);
      // The query can lag the callback by a moment; give it a few
      // seconds before asking Safaricom to retry the callback.
      for (let attempt = 0; verified.processing && attempt < 3; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        verified = await queryDarajaStkStatus(config, checkoutRequestId);
      }
    } catch (err) {
      console.error(
        "mpesa-callback Daraja verification failed:",
        err instanceof Error ? err.message : String(err),
      );
      return retry();
    }
    if (verified.processing || verified.resultCode === null) return retry();
    if (verified.resultCode !== resultCode) {
      // Forged or racing callback: Daraja's own state wins, and the
      // genuine callback (if any) will still be honoured when it lands.
      console.warn(
        "mpesa-callback result mismatch: callback",
        resultCode,
        "daraja",
        verified.resultCode,
        checkoutRequestId,
      );
      return ack();
    }

    if (payment.status === "success") {
      // Late genuine callback after query reconciliation: backfill receipt.
      if (resultCode !== 0) return ack();
      const items: Record<string, unknown> = {};
      for (const item of callback.CallbackMetadata?.Item || []) {
        if (item?.Name) items[String(item.Name)] = item.Value;
      }
      const receipt = String(items.MpesaReceiptNumber || "");
      const phone = normalizeKenyanPhone(String(items.PhoneNumber || ""));
      if (receipt && Number(items.Amount) === payment.amount_kes && phone === payment.phone) {
        await supabase.from("mpesa_payments")
          .update({ mpesa_receipt: receipt, raw_callback: payload })
          .eq("checkout_request_id", checkoutRequestId).is("mpesa_receipt", null);
      }
      return ack();
    }
    if (resultCode !== 0) {
      // 1032 = cancelled by user, 1037 = prompt timed out, others failed.
      const status = resultCode === 1032 ? "cancelled" : resultCode === 1037 ? "timeout" : "failed";
      await supabase
        .from("mpesa_payments")
        .update({
          status,
          result_code: resultCode,
          result_desc: resultDesc,
          raw_callback: payload,
          completed_at: new Date().toISOString(),
        })
        .eq("checkout_request_id", checkoutRequestId)
        .eq("status", "pending");
      return ack();
    }

    const items: Record<string, unknown> = {};
    for (const item of callback.CallbackMetadata?.Item || []) {
      if (item?.Name) items[String(item.Name)] = item.Value;
    }
    const amount = Number(items.Amount);
    const receipt = String(items.MpesaReceiptNumber || "");
    const phone = normalizeKenyanPhone(String(items.PhoneNumber || ""));
    if (!receipt || !phone || !Number.isInteger(amount) || amount <= 0) {
      console.warn("mpesa-callback success without receipt/amount/phone");
      return ack();
    }

    const { data: outcome, error } = await supabase.rpc("apply_mpesa_payment_success", {
      p_checkout_request_id: checkoutRequestId,
      p_mpesa_receipt: receipt,
      p_amount_kes: amount,
      p_phone: phone,
      p_raw_callback: payload,
    });
    if (error) {
      // Return 500 so Safaricom retries: the user has paid and the tier
      // must still be activated.
      console.error("mpesa-callback activation failed:", error.message);
      return retry();
    }
    if (outcome === "mismatch" || outcome === "unmatched") {
      console.warn("mpesa-callback not applied:", outcome, checkoutRequestId);
    }
    return ack();
  } catch (err) {
    console.error("mpesa-callback error:", err instanceof Error ? err.message : String(err));
    return darajaJson({ ResultCode: 1, ResultDesc: "Retry" }, 500);
  }
});
