import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

// CV entitlements: KES 10 grants up to 10 builds; KES 5 grants 1 AI revamp.
// POST { action: "status" } -> counters
// POST { action: "consume_build" } -> consume one build on export
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );
    const token = req.headers.get("Authorization")?.replace("Bearer ", "");
    const { data: auth, error: authError } = token
      ? await supabase.auth.getUser(token)
      : { data: null, error: true };
    if (authError || !auth?.user) return json({ error: "Not authenticated" }, 401);

    const { action } = await req.json().catch(() => ({}));
    const userId = auth.user.id;

    if (action === "consume_revamp") {
      const { data: remaining, error } = await supabase.rpc("consume_cv_revamp", {
        p_user_id: userId,
      });
      if (error) throw error;
      if (remaining === null || remaining < 0) {
        return json({ error: "Pay KES 5 to download the revamped CV", code: "revamp_payment_required" }, 402);
      }
      return json({ consumed: true, revampsRemaining: remaining });
    }

    if (action === "consume_build") {
      const { data: remaining, error } = await supabase.rpc("consume_cv_build", {
        p_user_id: userId,
      });
      if (error) throw error;
      if (remaining === null || remaining < 0) {
        return json({ error: "No CV builds remaining", code: "no_builds" }, 402);
      }
      return json({ consumed: true, buildsRemaining: remaining });
    }

    if (action !== "status") {
      return json({ error: "Unknown action" }, 400);
    }

    const { data } = await supabase
      .from("cv_entitlements")
      .select("builds_allowed, builds_used, revamps_allowed, revamps_used")
      .eq("user_id", userId)
      .maybeSingle();
    const buildsAllowed = data?.builds_allowed ?? 0;
    const buildsUsed = data?.builds_used ?? 0;
    const revampsAllowed = data?.revamps_allowed ?? 0;
    const revampsUsed = data?.revamps_used ?? 0;
    return json({
      buildsAllowed,
      buildsUsed,
      buildsRemaining: Math.max(0, buildsAllowed - buildsUsed),
      revampsAllowed,
      revampsUsed,
      revampsRemaining: Math.max(0, revampsAllowed - revampsUsed),
    });
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : String(error) },
      400,
    );
  }
});
