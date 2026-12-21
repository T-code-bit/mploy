import { describe, expect, it } from "vitest";
import {
  careerCoachChain,
  careerCoachPrimary,
  DEFAULT_GROQ_MODEL,
  DEFAULT_OPENROUTER_MODEL,
  validModelId,
} from "../../supabase/functions/_shared/provider-chain";

describe("career coach provider chain", () => {
  it("defaults to Gemini -> OpenRouter -> Groq -> other Gemini -> OpenAI", () => {
    expect(careerCoachChain("gemini")).toEqual([
      "gemini-configured",
      "openrouter",
      "groq",
      "gemini-all",
      "openai",
    ]);
  });

  it("puts OpenRouter and Groq before canned guidance in every configuration", () => {
    for (const primary of ["gemini", "openrouter", "groq", "openai"] as const) {
      const chain = careerCoachChain(primary);
      expect(chain).toContain("openrouter");
      expect(chain).toContain("groq");
      expect(chain.indexOf("openrouter")).toBeLessThan(chain.length);
      expect(chain.indexOf("groq")).toBeLessThan(chain.length);
    }
  });

  it("honours an explicitly configured primary provider", () => {
    expect(careerCoachChain("openrouter")).toEqual([
      "openrouter",
      "groq",
      "gemini-all",
      "openai",
    ]);
    expect(careerCoachChain("groq")).toEqual([
      "groq",
      "openrouter",
      "gemini-all",
      "openai",
    ]);
    expect(careerCoachChain("openai")).toEqual([
      "openai",
      "openrouter",
      "groq",
      "gemini-all",
    ]);
  });

  it("never repeats a step", () => {
    for (const primary of ["gemini", "openrouter", "groq", "openai"] as const) {
      const chain = careerCoachChain(primary);
      expect(new Set(chain).size).toBe(chain.length);
    }
  });

  it("parses the configured provider with Gemini as default", () => {
    expect(careerCoachPrimary(null)).toBe("gemini");
    expect(careerCoachPrimary("openrouter")).toBe("openrouter");
    expect(careerCoachPrimary("groq")).toBe("groq");
    expect(careerCoachPrimary("openai")).toBe("openai");
    expect(careerCoachPrimary("anything-else")).toBe("gemini");
  });

  it("accepts OpenRouter/Groq model ids and rejects unsafe ones", () => {
    expect(DEFAULT_OPENROUTER_MODEL).toBe("openrouter/free");
    expect(validModelId(DEFAULT_OPENROUTER_MODEL)).toBe(true);
    expect(DEFAULT_GROQ_MODEL).toBe("openai/gpt-oss-120b");
    expect(validModelId(DEFAULT_GROQ_MODEL)).toBe(true);
    expect(validModelId("gemini-3.5-flash")).toBe(true);
    expect(validModelId(null)).toBe(false);
    expect(validModelId("model; DROP TABLE")).toBe(false);
    expect(validModelId("")).toBe(false);
  });
});
