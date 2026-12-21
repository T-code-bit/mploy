// Career Coach provider fallback chain (pure logic, unit-tested from
// src/lib/career-coach-chain.test.ts).
//
// Default order: configured Gemini model -> OpenRouter -> Groq ->
// remaining Gemini models -> OpenAI -> canned guidance. OpenRouter's
// free router takes the second slot (Groq sign-up is currently
// blocked for the account owner, so its key may never arrive; the
// Groq slot stays for if/when it does). Remaining Gemini models come
// before OpenAI because they share the already-configured Gemini
// key, while OpenAI stays as the last AI attempt in case its billing
// is topped up. A provider with no key configured is skipped
// silently by the caller.
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b"
export const DEFAULT_OPENROUTER_MODEL = "openrouter/free"

export type CareerCoachStep =
  | "gemini-configured"
  | "gemini-all"
  | "openrouter"
  | "groq"
  | "openai"

export type CareerCoachPrimary = "gemini" | "openrouter" | "groq" | "openai"

export const careerCoachPrimary = (configured: string | null): CareerCoachPrimary =>
  configured === "openai" ? "openai"
    : configured === "groq" ? "groq"
    : configured === "openrouter" ? "openrouter"
    : "gemini"

export const careerCoachChain = (primary: CareerCoachPrimary): CareerCoachStep[] => {
  if (primary === "openrouter") return ["openrouter", "groq", "gemini-all", "openai"]
  if (primary === "groq") return ["groq", "openrouter", "gemini-all", "openai"]
  if (primary === "openai") return ["openai", "openrouter", "groq", "gemini-all"]
  return ["gemini-configured", "openrouter", "groq", "gemini-all", "openai"]
}

/** Model ids from integration settings are admin-supplied; only accept
 *  the safe charset providers use (includes Groq's "openai/gpt-oss-120b"). */
export const validModelId = (value: string | null): value is string =>
  typeof value === "string" && /^[a-zA-Z0-9._:/-]{1,100}$/.test(value)
