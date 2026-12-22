import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { darajaJson, normalizeKenyanPhone } from "../_shared/daraja.ts";

// Safaricom Daraja STK callback (verify_jwt = false; Safaricom cannot
// send a Supabase JWT). Trust comes from matching CheckoutRequestID +
// exact amount + exact phone against the pending mpesa_payments row we
// created in mpesa-stk-push, enforced inside apply_mpesa_payment_success.
// Always acknowledge with ResultCode 0 so Safaricom does not retry a
// callback we have already recorded.
serve(async (req) => {
  if (req.method !== "POST") return darajaJson({ error: "Method not allowed" }, 405);

  const ack = () => darajaJson({ ResultCode: 0, ResultDesc: "Accepted" });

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
    const resultCode = Number(callback.ResultCode);
    const resultDesc = String(callback.ResultDesc || "");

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
    const amount = Math.round(Number(items.Amount));
    const receipt = String(items.MpesaReceiptNumber || "");
    const phone = normalizeKenyanPhone(String(items.PhoneNumber || ""));
    if (!receipt || !phone || !Number.isFinite(amount)) {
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
      return darajaJson({ ResultCode: 1, ResultDesc: "Retry" }, 500);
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
