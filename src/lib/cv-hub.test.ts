import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const cv = readFileSync("src/pages/CVBuilder.tsx", "utf8");
const review = readFileSync("supabase/functions/ai-cv-review/index.ts", "utf8");
describe("CV hub tabs", () => {
  it("has Build / Revamp / AI Review / My CVs tabs", () => {
    for (const t of ['value="builder"', 'value="revamp"', 'value="score"', 'value="mycvs"']) expect(cv).toContain(t);
    expect(cv).toContain("AI CV Revamp");
    expect(cv).toContain("KES 5 only when you download");
  });
  it("AI review falls back beyond Gemini and surfaces server errors", () => {
    expect(review).toContain("openrouter.ai/api/v1/chat/completions");
    expect(review).toContain("api.groq.com/openai/v1/chat/completions");
    expect(review).toContain("ai_busy");
    expect(cv).toContain("context?.json()");
    expect(cv).toContain("aiError");
  });
});
