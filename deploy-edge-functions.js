#!/usr/bin/env node
/**
 * Deploy every checked-in Supabase Edge Function.
 *
 * Usage:
 *   SUPABASE_ACCESS_TOKEN=... node deploy-edge-functions.js
 *
 * The deployment token and all runtime secrets stay outside this repository.
 * Set SUPABASE_CLI to a Supabase CLI binary to bypass bunx when needed.
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const projectRef = "nlfokrpapmzgazcwfgcp";
const functionsDirectory = join(process.cwd(), "supabase", "functions");

if (!process.env.SUPABASE_ACCESS_TOKEN) {
  console.error("SUPABASE_ACCESS_TOKEN is required.");
  process.exit(1);
}

// Removed/dead functions are never deployed, even if a stale directory is
// still present locally: Clerk bridge and the old Stripe billing functions
// (payments are Paystack-only; check-subscription was the Stripe variant).
const EXCLUDED_FUNCTIONS = new Set([
  "clerk-session",
  "create-checkout",
  "customer-portal",
  "check-subscription",
]);

// Functions that authenticate by other means (webhook HMAC, unsubscribe
// token, access code) and must be deployed without JWT verification.
// supabase/config.toml carries the same settings for `supabase functions
// deploy` without this script; keep the two in sync.
const NO_VERIFY_JWT = new Set([
  "auth-email-hook",
  "admin-access-login",
  "account-auth",
  "google-auth",
  "paystack-webhook",
  "verify-recaptcha",
  "newsletter-unsubscribe",
  // Safaricom cannot send a Supabase JWT; mpesa-callback verifies the
  // payment with Daraja's STK query before mutating anything.
  "mpesa-callback",
]);

const functionNames = readdirSync(functionsDirectory, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_"))
  .map((entry) => entry.name)
  .filter((name) => !EXCLUDED_FUNCTIONS.has(name))
  .sort();

const cli = process.env.SUPABASE_CLI ?? "bunx";
for (const functionName of functionNames) {
  console.log(`Deploying ${functionName}…`);
  const deployArgs = [
    "functions", "deploy", functionName,
    "--project-ref", projectRef, "--use-api",
    ...(NO_VERIFY_JWT.has(functionName) ? ["--no-verify-jwt"] : []),
  ];
  const args = process.env.SUPABASE_CLI
    ? deployArgs
    : ["--yes", "supabase", ...deployArgs];
  const result = spawnSync(cli, args, { stdio: "inherit", env: process.env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

console.log(`Deployed ${functionNames.length} Supabase Edge Functions.`);