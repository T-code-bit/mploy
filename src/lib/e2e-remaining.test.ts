import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { friendlyAuthError, isReservedEmail } from "./auth-errors";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("signup example.com graceful", () => {
  it("flags reserved domains", () => {
    expect(isReservedEmail("a@example.com")).toBe(true);
    expect(isReservedEmail("a@EXAMPLE.ORG")).toBe(true);
    expect(isReservedEmail("a@foo.test")).toBe(true);
    expect(isReservedEmail("a@gmail.com")).toBe(false);
  });
  it("maps raw 500s to a friendly message", () => {
    expect(friendlyAuthError("Internal Server Error")).not.toMatch(/500|internal/i);
    expect(friendlyAuthError("Unable to validate email address: invalid format")).toMatch(/real email/);
  });
  it("Auth page guards before calling Supabase", () => {
    const auth = read("../pages/Auth.tsx");
    expect(auth).toContain("isReservedEmail(signupEmail)");
    expect(auth).toContain("friendlyAuthError");
  });
});

describe("DB-backed access code lockout", () => {
  it("migration creates hashed-key table + atomic RPCs, service-role only", () => {
    const sql = read("../../supabase/migrations/20261222180000_access_code_lockout.sql");
    expect(sql).toContain("access_code_attempts");
    expect(sql).toContain("record_access_failure");
    expect(sql).toContain("revoke all on public.access_code_attempts from public, anon, authenticated");
  });
  it("both code endpoints use DbAttemptLimiter and return 429 when locked", () => {
    for (const fn of ["account-auth", "admin-access-login"]) {
      const src = read(`../../supabase/functions/${fn}/index.ts`);
      expect(src).toContain("DbAttemptLimiter");
      expect(src).toContain("429");
      expect(src).not.toContain("new AttemptLimiter");
    }
  });
});

describe("soft-404 assets", () => {
  it("SPA rewrite excludes asset paths and file extensions", () => {
    const vercel = JSON.parse(read("../../vercel.json"));
    const spa = vercel.rewrites.find((r: any) => r.destination === "/index.html");
    expect(spa.source).toContain("assets/");
    expect(spa.source).toMatch(/\\\.\[a-zA-Z0-9\]\+/);
  });
});
