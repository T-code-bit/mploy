import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { getIntegrationSetting } from "../_shared/integration-settings.ts";
import { activeTier } from "../_shared/security.ts";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
const GEMINI_MODEL_FALLBACKS = [DEFAULT_GEMINI_MODEL, "gemini-3.6-flash", "gemini-3.1-flash-lite"];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const readJsonBody = async (req: Request, maxBytes: number) => {
  if (!req.body) throw new Error("Request body is required");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Request is too large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
};

const safeText = (value: unknown, max = 4_000) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    if (userError || !userData.user) {
      return new Response(JSON.stringify({ error: "Sign in to use AI CV review." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Server-side tier check: AI CV review is a Premium feature
    // (src/lib/subscription.ts limits.cvReview / atsScore). The browser gate
    // is UX only; this is the enforcement point.
    if ((await activeTier(admin, userData.user.id)) !== "premium") {
      return new Response(
        JSON.stringify({ error: "AI CV review requires a Premium plan.", code: "premium_required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const { data: allowed, error: quotaError } = await admin.rpc("consume_career_coach_quota", {
      p_user_id: userData.user.id,
      p_limit: 20,
    });
    if (quotaError) throw quotaError;
    if (!allowed) {
      return new Response(JSON.stringify({ error: "Server Currently Busy" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const apiKey = await getIntegrationSetting(admin, "gemini_api_key");

    let cvData: Record<string, any>;
    try {
      const body = await readJsonBody(req, 512 * 1024);
      if (!body?.cvData || typeof body.cvData !== "object" || Array.isArray(body.cvData)) {
        throw new Error("No CV data provided");
      }
      cvData = body.cvData;
    } catch (error) {
      return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Invalid CV data" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const experiences = Array.isArray(cvData.experiences) ? cvData.experiences.slice(0, 30) : [];
    const educations = Array.isArray(cvData.educations) ? cvData.educations.slice(0, 20) : [];
    const skills = Array.isArray(cvData.skills) ? cvData.skills.slice(0, 100) : [];

    const cvSummary = `
Name: ${safeText(cvData.fullName, 200) || "Not provided"}
Email: ${safeText(cvData.email, 320) || "Not provided"}
Summary: ${safeText(cvData.summary, 8_000) || "Not provided"}
Experience: ${experiences.map((e: any) => `${safeText(e?.title, 300)} at ${safeText(e?.company, 300)}: ${safeText(e?.description, 4_000)}`).join("; ") || "None"}
Education: ${educations.map((e: any) => `${safeText(e?.degree, 300)} from ${safeText(e?.institution, 300)} (${safeText(e?.year, 40)})`).join("; ") || "None"}
Skills: ${skills.map((skill: unknown) => safeText(skill, 100)).filter(Boolean).join(", ") || "None"}
    `.trim().slice(0, 60_000);

    const systemPrompt = `You are an expert CV reviewer and ATS optimization specialist. Analyze CVs and provide actionable, specific suggestions to improve ATS compatibility and content quality. Be concise but thorough. Format your response as numbered suggestions. Focus on:
1. Keyword optimization for ATS systems
2. Content improvements (action verbs, quantifiable achievements)
3. Section-specific feedback
4. Missing elements that hurt ATS scores
5. Rewording suggestions for weak sections`;
    const userPrompt = `Please analyze this CV and provide specific improvement suggestions:\n\n${cvSummary}`;
    const withTimeout = async (url: string, init: RequestInit, ms: number) => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), ms);
      try { return await fetch(url, { ...init, signal: ctrl.signal }); }
      finally { clearTimeout(t); }
    };
    let suggestions = "";
    let provider = "";
    // 1) Gemini (configured model, then fallbacks on any failure — the
    // old code only fell back on 400/404, so a 429/503 quota blip made
    // AI Review look broken with no second chance).
    if (apiKey) {
      const configuredModel = await getIntegrationSetting(admin, "gemini_model");
      const model = configuredModel && /^[a-zA-Z0-9._:-]{1,100}$/.test(configuredModel)
        ? configuredModel : DEFAULT_GEMINI_MODEL;
      for (const candidate of [model, ...GEMINI_MODEL_FALLBACKS.filter((m) => m !== model)]) {
        try {
          const response = await withTimeout(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:generateContent`,
            { method: "POST", headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents: [{ role: "user", parts: [{ text: userPrompt }] }],
                generationConfig: { maxOutputTokens: 1200, temperature: 0.35 },
              }) }, 15_000);
          if (!response.ok) { console.warn("ai-cv-review Gemini unavailable:", candidate, response.status); continue; }
          const data = await response.json();
          suggestions = data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("").trim() || "";
          if (suggestions) { provider = "gemini"; break; }
        } catch (e) { console.warn("ai-cv-review Gemini error:", candidate, String(e).slice(0, 200)); }
      }
    }
    // 2) OpenRouter free models, 3) Groq — same fallback chain as Career Coach.
    const tryOpenAiCompatible = async (name: string, url: string, keySetting: string, envKey: string, body: Record<string, unknown>) => {
      const key = (await getIntegrationSetting(admin, keySetting)) || Deno.env.get(envKey) || null;
      if (!key) return "";
      try {
        const response = await withTimeout(url, {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "HTTP-Referer": "https://www.go-mploy.com", "X-Title": "M-Ploy" },
          body: JSON.stringify({ ...body, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }], max_tokens: 1200, temperature: 0.35 }),
        }, 20_000);
        if (!response.ok) { console.warn(`ai-cv-review ${name} unavailable:`, response.status); return ""; }
        const data = await response.json();
        if (data.error) { console.warn(`ai-cv-review ${name} embedded error`); return ""; }
        const text = data.choices?.[0]?.message?.content;
        return typeof text === "string" ? text.trim() : "";
      } catch (e) { console.warn(`ai-cv-review ${name} error:`, String(e).slice(0, 200)); return ""; }
    };
    if (!suggestions) {
      suggestions = await tryOpenAiCompatible("OpenRouter", "https://openrouter.ai/api/v1/chat/completions",
        "openrouter_api_key", "OPENROUTER_API_KEY",
        { models: ["google/gemma-4-26b-a4b-it:free", "google/gemma-4-31b-it:free", "openrouter/free"], reasoning: { effort: "low", exclude: true } });
      if (suggestions) provider = "openrouter";
    }
    if (!suggestions) {
      const groqModel = (await getIntegrationSetting(admin, "groq_model")) || "openai/gpt-oss-120b";
      suggestions = await tryOpenAiCompatible("Groq", "https://api.groq.com/openai/v1/chat/completions",
        "groq_api_key", "GROQ_API_KEY", { model: groqModel });
      if (suggestions) provider = "groq";
    }
    if (!suggestions) {
      return new Response(JSON.stringify({ error: "AI review is busy right now — please try again in a minute.", code: "ai_busy" }), {
        status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ suggestions, provider }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("ai-cv-review error:", e);
    return new Response(JSON.stringify({ error: "Server Currently Busy" }), {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
