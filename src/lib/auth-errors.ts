/** Friendly auth errors + reserved-email guard (example.com etc. 500s in
 * Supabase Auth / the email hook because confirmation mail is undeliverable). */

const RESERVED_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "example.edu",
]);

export const isReservedEmail = (email: string): boolean => {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return (
    RESERVED_DOMAINS.has(domain) ||
    domain.endsWith(".example") ||
    domain.endsWith(".test") ||
    domain.endsWith(".invalid") ||
    domain === "localhost"
  );
};

export const RESERVED_EMAIL_MESSAGE =
  "Please use a real email address you can access — example/test addresses cannot receive confirmation mail.";

export const friendlyAuthError = (message?: string): string => {
  const msg = message || "Authentication failed";
  const lower = msg.toLowerCase();
  if (lower.includes("invalid login credentials"))
    return "Invalid email or password. Please check your details and try again.";
  if (lower.includes("email not confirmed"))
    return "Please confirm your email first, then sign in.";
  if (lower.includes("already registered") || lower.includes("already exists"))
    return "This email already has an account. Please sign in instead.";
  if (
    lower.includes("example.com") ||
    lower.includes("unable to validate email") ||
    lower.includes("invalid email") ||
    lower.includes("email address is invalid") ||
    lower.includes("undeliverable") ||
    lower.includes("not a valid email")
  )
    return RESERVED_EMAIL_MESSAGE;
  if (lower.includes("rate limit") || lower.includes("too many"))
    return "Too many attempts. Please wait a few minutes and try again.";
  if (lower.includes("password")) return msg;
  if (lower.includes("failed to fetch") || lower.includes("network"))
    return "Could not reach the login server. Check your internet connection and try again.";
  // Never surface raw 500s / internal errors to users.
  if (
    lower.includes("500") ||
    lower.includes("internal server error") ||
    lower.includes("unexpected_failure") ||
    lower.includes("database error") ||
    lower.includes("error sending") ||
    lower.includes("confirmation email")
  )
    return "We could not complete that just now. Check the email address is real and reachable, then try again in a moment.";
  return msg;
};
