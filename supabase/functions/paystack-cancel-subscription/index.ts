import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { getIntegrationSetting } from "../_shared/integration-settings.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
const unauthorized = () => respond({ error: "Not authenticated" }, 401);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return unauthorized();
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData.user) return unauthorized();

    const paystackKey = await getIntegrationSetting(supabase, "paystack_secret_key");
    if (!paystackKey) throw new Error("Paystack is not configured in Admin → Integrations");

    const { data: row } = await supabase
      .from("paystack_subscribers")
      .select("subscription_code, email_token")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (!row?.subscription_code || !row?.email_token) {
      throw new Error("No active subscription found");
    }

    const res = await fetch("https://api.paystack.co/subscription/disable", {
      method: "POST",
      headers: { Authorization: `Bearer ${paystackKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ code: row.subscription_code, token: row.email_token }),
    });
    const json = await res.json();
    if (!res.ok || !json.status) throw new Error(json.message || "Cancel failed");

    await supabase.from("paystack_subscribers")
      .update({ status: "cancelled", tier: "free" })
      .eq("user_id", userData.user.id);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500,
    });
  }
});
