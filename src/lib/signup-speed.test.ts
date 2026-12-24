import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("signup speed guards", () => {
  it("auth page does not pull framer-motion and navigates optimistically", () => {
    const auth = read("src/pages/Auth.tsx");
    expect(auth).not.toContain("framer-motion");
    expect(auth).toContain('navigate(destinationFor("job_seeker")');
    expect(auth).toContain("mploy-google-auth-configured");
  });
  it("chrome is lazy and hidden on auth; vendors split; supabase preconnected", () => {
    const app = read("src/App.tsx");
    expect(app).toContain('lazy(() => import("@/components/PromoBanners"))');
    expect(app).toContain("isAuth");
    expect(read("vite.config.ts")).toContain("vendor-supabase");
    expect(read("index.html")).toContain("nlfokrpapmzgazcwfgcp.supabase.co");
  });
  it("privileged guards still wait for authoritative role", () => {
    expect(read("src/components/ProtectedRoute.tsx")).toContain("roleLoading");
    expect(read("src/contexts/AuthContext.tsx")).toContain("setRoleLoading(false)");
  });
});
