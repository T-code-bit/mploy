import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { getIntegrationSetting } from "../_shared/integration-settings.ts";

// AI CV revamp (KES 5 at download; Preview is FREE, Brian 2026-12-22).
// Target-role revamp: the user picks a market job (Engineer, Teacher,
// Lecturer, Pilot, custom…) and may paste a job advert. AI tailors the
// CV to that role: keeps every true fact, removes details unnecessary
// for the role, adds only ATS keywords the CV supports, and NEVER
// invents qualifications, licences, employers, dates or achievements —
// missing requirements are reported as honest gaps instead.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });

const GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite"];
const GENERAL_ROLE = "General / ATS only";

const withTimeout = async (url: string, init: RequestInit, ms: number) => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctrl.signal }); }
  finally { clearTimeout(t); }
};

const parseJson = (raw: string): any => {
  const cleaned = raw.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  try { return JSON.parse(cleaned); } catch { /* fall through */ }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
  }
  return null;
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    const { data: auth, error: authError } = token
      ? await supabase.auth.getUser(token)
      : { data: null, error: true };
    if (authError || !auth?.user) return json({ error: "Not authenticated" }, 401);
    const userId = auth.user.id;

    const body = await req.json().catch(() => ({}));
    const cvText = typeof body?.text === "string" ? body.text.trim().slice(0, 30000) : "";
    if (cvText.length < 200) {
      return json(
        { error: "Could not read enough text from that file. Try a PDF or DOCX with selectable text." },
        400,
      );
    }
    const targetRole = (typeof body?.targetRole === "string"
      ? body.targetRole.replace(/\s+/g, " ").trim().slice(0, 80)
      : "") || GENERAL_ROLE;
    const jobAdvert = typeof body?.jobAdvert === "string"
      ? body.jobAdvert.trim().slice(0, 8000)
      : "";
    const targeted = targetRole !== GENERAL_ROLE;

    // Free preview, rate-limited to protect AI quota.
    const { data: allowed, error: quotaError } = await supabase.rpc(
      "consume_career_coach_quota",
      { p_user_id: userId, p_limit: 10 },
    );
    if (quotaError) throw quotaError;
    if (!allowed) return json({ error: "Server Currently Busy" }, 429);

    const systemPrompt = `You are an expert CV writer and ATS optimization specialist for the Kenyan and East African job market. You revamp CVs toward a target role.

HARD RULES — truthfulness above all:
1. NEVER invent qualifications, degrees, licences (e.g. pilot licence, TSC number, nursing licence), certifications, employers, job titles held, dates, grades, memberships or achievements. If the target role normally requires something the CV does not show, do NOT add it — list it under "gaps" so the user knows honestly.
2. Keep every true fact that is relevant: name, contacts, employers, dates, education. Reorder and re-emphasise so the most role-relevant experience comes first.
3. Remove or compress details unnecessary for the target role (irrelevant duties, hobbies, outdated unrelated jobs can be shortened) and list what you removed under "removedIrrelevant".
4. Rewrite with strong action verbs. Quantify only where the original CV supports a number — never fabricate metrics.
5. Add ATS keywords for the target role ONLY where the person's real experience supports them; list them under "keywordsAdded". Mirror job-advert wording only for requirements the CV genuinely meets.
6. The summary must position the person for the target role using only their real background. If their background is a career change, say so honestly and highlight transferable skills.
7. Skills: only skills evidenced in the CV, phrased with standard ATS terms for the role.
8. Plain ATS-safe text: no tables, no emojis, standard section content.`;

    const userPrompt = `TARGET ROLE: ${targeted ? targetRole : "General professional role (ATS polish only, no specific targeting)"}
${jobAdvert ? `\nJOB ADVERT (mirror only requirements the CV genuinely meets):\n${jobAdvert}\n` : ""}
Revamp the CV below for the target role following the hard rules.

Return ONLY valid JSON with this exact shape:
{"fullName":"","email":"","phone":"","location":"","linkedinUrl":"","portfolioUrl":"","summary":"","experiences":[{"title":"","company":"","startDate":"","endDate":"","description":""}],"educations":[{"degree":"","institution":"","year":""}],"skills":[""],"atsTips":["","",""],"matchSummary":"","removedIrrelevant":[""],"keywordsAdded":[""],"gaps":[""]}

- "matchSummary": 1-2 honest sentences on how this CV now matches the target role.
- "gaps": requirements of the role/advert NOT evidenced in the CV (empty array if none). Never fill these by inventing.

CV TEXT:
${cvText}`;

    let revamped: any = null;
    let provider = "";

    // 1) Gemini models.
    const geminiKey = await getIntegrationSetting(supabase, "gemini_api_key");
    if (geminiKey) {
      for (const model of GEMINI_MODELS) {
        try {
          const res = await withTimeout(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: "POST",
              headers: { "x-goog-api-key": geminiKey, "Content-Type": "application/json" },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents: [{ role: "user", parts: [{ text: userPrompt }] }],
                generationConfig: {
                  maxOutputTokens: 4000,
                  temperature: 0.3,
                  responseMimeType: "application/json",
                },
              }),
            },
            30_000,
          );
          if (!res.ok) { console.warn("cv-revamp Gemini unavailable:", model, res.status); continue; }
          const data = await res.json().catch(() => null);
          const raw = data?.candidates?.[0]?.content?.parts
            ?.map((p: { text?: string }) => p.text || "").join("").trim();
          revamped = raw ? parseJson(raw) : null;
          if (revamped && typeof revamped === "object") { provider = "gemini"; break; }
        } catch (e) { console.warn("cv-revamp Gemini error:", model, String(e).slice(0, 200)); }
      }
    }

    // 2) OpenRouter free, 3) Groq — same fallback chain as AI Review,
    // so a Gemini quota blip no longer breaks revamp.
    const tryOpenAiCompatible = async (
      name: string, url: string, keySetting: string, envKey: string,
      extra: Record<string, unknown>,
    ) => {
      const key = (await getIntegrationSetting(supabase, keySetting)) || Deno.env.get(envKey) || null;
      if (!key) return null;
      try {
        const res = await withTimeout(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${key}`, "Content-Type": "application/json",
            "HTTP-Referer": "https://www.go-mploy.com", "X-Title": "M-Ploy",
          },
          body: JSON.stringify({
            ...extra,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            max_tokens: 4000, temperature: 0.3,
          }),
        }, 45_000);
        if (!res.ok) { console.warn(`cv-revamp ${name} unavailable:`, res.status); return null; }
        const data = await res.json().catch(() => null);
        if (!data || data.error) { console.warn(`cv-revamp ${name} embedded error`); return null; }
        const text = data.choices?.[0]?.message?.content;
        return typeof text === "string" ? parseJson(text) : null;
      } catch (e) { console.warn(`cv-revamp ${name} error:`, String(e).slice(0, 200)); return null; }
    };
    if (!revamped) {
      revamped = await tryOpenAiCompatible(
        "OpenRouter", "https://openrouter.ai/api/v1/chat/completions",
        "openrouter_api_key", "OPENROUTER_API_KEY",
        { models: ["google/gemma-4-26b-a4b-it:free", "google/gemma-4-31b-it:free", "openrouter/free"], reasoning: { effort: "low", exclude: true } },
      );
      if (revamped) provider = "openrouter";
    }
    if (!revamped) {
      const groqModel = (await getIntegrationSetting(supabase, "groq_model")) || "openai/gpt-oss-120b";
      revamped = await tryOpenAiCompatible(
        "Groq", "https://api.groq.com/openai/v1/chat/completions",
        "groq_api_key", "GROQ_API_KEY", { model: groqModel },
      );
      if (revamped) provider = "groq";
    }
    if (!revamped || typeof revamped !== "object") {
      return json({ error: "AI revamp is busy right now. Try again in a moment.", code: "ai_busy" }, 503);
    }

    const str = (v: unknown, max = 500) =>
      typeof v === "string" ? v.slice(0, max) : "";
    const strList = (v: unknown, maxItems: number, maxLen: number) =>
      (Array.isArray(v) ? v : []).slice(0, maxItems)
        .map((s: unknown) => str(s, maxLen)).filter(Boolean);
    return json({
      revamped: {
        fullName: str(revamped.fullName, 200),
        email: str(revamped.email, 320),
        phone: str(revamped.phone, 60),
        location: str(revamped.location, 200),
        linkedinUrl: str(revamped.linkedinUrl, 500),
        portfolioUrl: str(revamped.portfolioUrl, 500),
        summary: str(revamped.summary, 3000),
        experiences: (Array.isArray(revamped.experiences) ? revamped.experiences : [])
          .slice(0, 15)
          .map((e: any) => ({
            title: str(e?.title, 300),
            company: str(e?.company, 300),
            startDate: str(e?.startDate, 60),
            endDate: str(e?.endDate, 60),
            description: str(e?.description, 3000),
          })),
        educations: (Array.isArray(revamped.educations) ? revamped.educations : [])
          .slice(0, 10)
          .map((e: any) => ({
            degree: str(e?.degree, 300),
            institution: str(e?.institution, 300),
            year: str(e?.year, 60),
          })),
        skills: strList(revamped.skills, 40, 100),
        atsTips: strList(revamped.atsTips, 5, 300),
        matchSummary: str(revamped.matchSummary, 600),
        removedIrrelevant: strList(revamped.removedIrrelevant, 8, 200),
        keywordsAdded: strList(revamped.keywordsAdded, 20, 80),
        gaps: strList(revamped.gaps, 8, 250),
      },
      targetRole,
      usedJobAdvert: !!jobAdvert,
      provider,
      preview: true,
    });
  } catch (error) {
    console.error("cv-revamp error:", error);
    return json({ error: "Server Currently Busy" }, 503);
  }
});
