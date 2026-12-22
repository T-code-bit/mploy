/** Multi-role "hats": one login, several hats.
 * job_seeker is the default hat every account holds; employer is added only
 * via the server-verified access-code flow (or admin grant); seller is added
 * by creating a storefront (seller_accounts row); admin is separate and is
 * never self-granted. Roles come only from user_roles + seller_accounts. */
export type Hat = "job_seeker" | "employer" | "seller" | "admin";

export interface Hats {
  jobSeeker: boolean;
  employer: boolean;
  seller: boolean;
  admin: boolean;
}

export const hatsFrom = (roles: readonly string[], hasSellerAccount: boolean): Hats => ({
  // Job-seeker hat exists only when its user_roles row exists (created at
  // signup, or self-activated later from Profile). Seller/employer hats do
  // not imply it, so a seller-only account can add it themselves.
  jobSeeker: roles.includes("job_seeker"),
  employer: roles.includes("employer"),
  seller: hasSellerAccount,
  admin: roles.includes("admin"),
});

export const hatHome = (hat: Hat): string =>
  hat === "admin" ? "/admin" : hat === "employer" ? "/employer" : hat === "seller" ? "/seller/dashboard" : "/dashboard";

export const hatLabel = (hat: Hat): string =>
  hat === "job_seeker" ? "Job Seeker" : hat === "employer" ? "Employer" : hat === "seller" ? "Seller" : "Admin";

/** Hats the user can switch between, in display order. */
export const switchableHats = (hats: Hats): Hat[] => {
  const list: Hat[] = [];
  if (hats.jobSeeker) list.push("job_seeker");
  if (hats.employer) list.push("employer");
  if (hats.seller) list.push("seller");
  if (hats.admin) list.push("admin");
  return list;
};

/** True when a signup response means the email already has an account.
 * Supabase returns a user with empty identities for an existing email when
 * confirmation is enabled, and an "already registered" error otherwise. */
export const isExistingEmailSignup = (
  errorMessage: string | null | undefined,
  identities: readonly unknown[] | null | undefined,
): boolean => {
  const msg = (errorMessage ?? "").toLowerCase();
  if (msg.includes("already registered") || msg.includes("already exists")) return true;
  return Array.isArray(identities) && identities.length === 0;
};

export const EXISTING_EMAIL_GUIDANCE =
  "This email already has an M-Ploy account — one login works for every role. Sign in with the same email, then add the extra hat from your Profile (Become a Job Seeker / Become an Employer / Sell on M-Ploy). No second account needed.";
