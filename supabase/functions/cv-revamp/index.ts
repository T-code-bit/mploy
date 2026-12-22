import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { getIntegrationSetting } from "../_shared/integration-settings.ts";

// AI CV revamp (KES 5 credit): takes extracted text from an uploaded
// PDF/DOCX, returns ATS-optimized structured CV fields for the builder.
// Preview is FREE (Brian 2026-12-22): KES 5 is charged only when the
// user downloads the revamped CV (consume_revamp at export).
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

const MODELS = ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite"];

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
    const userId = auth.user.id;

    const { text } = await req.json().catch(() => ({}));
    const cvText = typeof text === "string" ? text.trim().slice(0, 30000) : "";
    if (cvText.length < 200) {
      return json(
        { error: "Could not read enough text from that file. Try a PDF or DOCX with selectable text." },
        400,
      );
    }

    // Free preview, rate-limited to protect AI quota.
    const { data: allowed, error: quotaError } = await supabase.rpc(
      "consume_career_coach_quota",
      { p_user_id: userId, p_limit: 10 },
    );
    if (quotaError) throw quotaError;
    if (!allowed) return json({ error: "Server Currently Busy" }, 429);

    const apiKey = await getIntegrationSetting(supabase, "gemini_api_key");
    if (!apiKey) return json({ error: "Server Currently Busy" }, 503);

    const prompt = `You are an expert CV writer and ATS optimization specialist. Revamp the CV below: keep every true fact (names, employers, dates, qualifications), never invent experience, but rewrite with strong action verbs, quantified achievements where the original supports them, ATS keywords, and a sharp professional summary.

Return ONLY valid JSON with this exact shape:
{"fullName":"","email":"","phone":"","location":"","linkedinUrl":"","portfolioUrl":"","summary":"","experiences":[{"title":"","company":"","startDate":"","endDate":"","description":""}],"educations":[{"degree":"","institution":"","year":""}],"skills":[""],"atsTips":["","",""]}

CV TEXT:
${cvText}`;

    let revamped: any = null;
    let lastStatus = 0;
    for (const model of MODELS) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 3000,
              temperature: 0.35,
              responseMimeType: "application/json",
            },
          }),
        },
      );
      lastStatus = res.status;
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      const raw = data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("")
        .trim();
      if (!raw) continue;
      try {
        revamped = JSON.parse(raw.replace(/^```json\s*|\s*```$/g, ""));
        break;
      } catch {
        continue;
      }
    }
    if (!revamped || typeof revamped !== "object") {
      console.error("cv-revamp AI failed, last status", lastStatus);
      return json({ error: "AI revamp is busy right now. Try again in a moment." }, 503);
    }


    const str = (v: unknown, max = 500) =>
      typeof v === "string" ? v.slice(0, max) : "";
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
        skills: (Array.isArray(revamped.skills) ? revamped.skills : [])
          .slice(0, 40)
          .map((s: unknown) => str(s, 100))
          .filter(Boolean),
        atsTips: (Array.isArray(revamped.atsTips) ? revamped.atsTips : [])
          .slice(0, 5)
          .map((s: unknown) => str(s, 300))
          .filter(Boolean),
      },
      preview: true,
    });
  } catch (error) {
    console.error("cv-revamp error:", error);
    return json({ error: "Server Currently Busy" }, 503);
  }
});
