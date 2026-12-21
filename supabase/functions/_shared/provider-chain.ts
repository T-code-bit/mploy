// Career Coach provider fallback chain (pure logic, unit-tested from
// src/lib/career-coach-chain.test.ts).
//
// Default order: configured Gemini model -> Groq -> remaining Gemini
// models -> OpenAI -> canned guidance. Groq (free tier, fast) takes
// the second slot that OpenAI used to hold before its quota ran out;
// remaining Gemini models come before OpenAI because they share the
// already-configured Gemini key, while OpenAI stays in the chain as
// the last AI attempt in case its billing is topped up. A provider
// with no key configured is skipped silently by the caller.
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"

export type CareerCoachStep =
  | "gemini-configured"
  | "gemini-all"
  | "groq"
  | "openai"

export type CareerCoachPrimary = "gemini" | "groq" | "openai"

export const careerCoachPrimary = (configured: string | null): CareerCoachPrimary =>
  configured === "openai" ? "openai" : configured === "groq" ? "groq" : "gemini"

export const careerCoachChain = (primary: CareerCoachPrimary): CareerCoachStep[] => {
  if (primary === "groq") return ["groq", "gemini-all", "openai"]
  if (primary === "openai") return ["openai", "groq", "gemini-all"]
  return ["gemini-configured", "groq", "gemini-all", "openai"]
}

/** Model ids from integration settings are admin-supplied; only accept
 *  the safe charset providers use (includes Groq's "openai/gpt-oss-120b"). */
export const validModelId = (value: string | null): value is string =>
  typeof value === "string" && /^[a-zA-Z0-9._:/-]{1,100}$/.test(value)
