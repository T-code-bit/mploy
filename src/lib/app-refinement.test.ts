import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
describe("app/website separation + social icons", () => {
  it("app settings/more/notifications are app-only with website equivalents", () => {
    const app = read("../App.tsx");
    expect(app).toContain('websiteTo="/profile"><AppSettings />');
    expect(app).toContain('websiteTo="/"><AppMore />');
    expect(app).toContain('isAppMode() ? "/app/settings" : "/profile"');
  });
  it("app home is detailed and scrollable (v1.3.0)", () => {
    const home = read("../pages/app/AppHome.tsx");
    for (const s of ["Stop", "Searching.", "Getting", "Hired.", "app-hero-word", "Welcome to M-Ploy", "app-hero-chip", "app-hero-logo", "Browse jobs", "Your Academy certificate journey", "Plans that grow with you",
      "The Agile Jobseeker", "Quick answers", "ShareApp", "Latest verified jobs", "Upcoming events"])
      expect(home).toContain(s);
    expect(home).toContain(".limit(5)");
    expect(home).not.toContain("ContactDevelopers");
    const more = read("../pages/app/AppMore.tsx");
    expect(more).toContain("<ContactDevelopers />");
    expect(more).not.toContain("bg-gradient-to-br");
    expect(more).toContain("contact card remains on More");
    const css = read("../index.css");
    expect(css).toContain("@keyframes app-hero-rise");
    expect(css).toContain("prefers-reduced-motion");
  });
  it("social icons are normal size, verified partner accounts only", () => {
    const s = read("../components/SocialLinks.tsx");
    expect(s).toContain("h-5 w-5");
    expect(s).toContain("h-11 w-11");
    expect(s).toContain("betheleader001");
    expect(s).not.toMatch(/facebook\.com\/mploy|instagram\.com\/mploy/);
  });
});
describe("career coach platform knowledge", () => {
  it("covers payments, app install, kids, marketplace accurately", () => {
    const fn = read("../../supabase/functions/career-coach/index.ts");
    for (const s of ["KES 10", "KES 999", "KES 1,999", "first 3 lessons", "first 10 lessons", "all 36 lessons",
      "STK prompt", "go-mploy.com/download", "Add to Home Screen", "Add to Dock", "parent PIN",
      "no master code", "$1 USD/month", "+254 793 264 418", "The Agile Jobseeker", "KSh 1,000",
      "never share access codes", "Remote push is not live yet"]) expect(fn).toContain(s);
  });
});
describe("app home spacing (v1.2.2)", () => {
  it("AppShell renders before Routes so top spacer clears the fixed bar", () => {
    const app = read("../App.tsx");
    expect(app.indexOf("<AppShell />")).toBeLessThan(app.indexOf("<Routes>"));
    expect(app.indexOf("<AppShellBottomSpacer />")).toBeGreaterThan(app.indexOf("</Routes>"));
  });
  it("top bar and home have breathing room, 44px targets", () => {
    const shell = read("../components/app/AppShell.tsx");
    expect(shell).toContain("px-5 h-16");
    expect(shell).toContain("h-11 w-11 flex items-center justify-center");
    const home = read("../pages/app/AppHome.tsx");
    expect(home).toContain("px-5 pt-7");
    expect(home).toContain("space-y-8");
    expect(home).toContain("grid-cols-4 gap-3");
  });
});

describe("share app + linked devices (v1.3.1)", () => {
  it("share sheet, QR, copy link and WhatsApp on download/settings/home", () => {
    const s = read("../components/app/ShareApp.tsx");
    for (const x of ["go-mploy.com/download", "api.qrserver.com", "Copy link", "wa.me"]) expect(s).toContain(x);
    expect(read("../pages/Download.tsx")).toContain("ShareApp");
    expect(read("../pages/app/AppHome.tsx")).toContain("ShareApp");
  });
  it("linked devices honest about session limits", () => {
    const l = read("../components/app/LinkedDevices.tsx");
    expect(l).toContain("Add another device");
    expect(l).toContain("can&apos;t list or sign out your other devices");
    expect(read("../pages/app/AppSettings.tsx")).toContain("LinkedDevices");
  });
});

describe("biometric lock + TOTP 2FA (v1.4.0)", () => {
  it("app lock is device-level with PIN fallback, kids PIN separate", () => {
    const l = read("./app-lock.ts");
    for (const x of ["isUserVerifyingPlatformAuthenticatorAvailable", "userVerification", "SHA-256", "NOT server 2FA"]) expect(l).toContain(x);
    expect(read("../components/app/AppLock.tsx")).toContain("Kids parent PIN is separate");
    expect(read("../App.tsx")).toContain("<AppLock />");
  });
  it("TOTP via Supabase MFA + manifest biometric permission", () => {
    const s = read("../components/app/SecuritySettings.tsx");
    for (const x of ["auth.mfa.enroll", "auth.mfa.verify", "auth.mfa.unenroll"]) expect(s).toContain(x);
    expect(read("../../android/app/src/main/AndroidManifest.xml")).toContain("USE_BIOMETRIC");
  });
});

describe("admin-assisted Kids PIN reset", () => {
  it("no master code, admin role checked, audit logged, force new PIN", () => {
    const mig = read("../../supabase/migrations/20261222080000_kids_pin_admin_reset.sql");
    for (const x of ["has_role", "kids_pin_reset_audit", "pin_reset_required", "gen_random_bytes"])
      expect(mig).toContain(x);
    expect(mig).toContain('NO master code');
    expect(read("../components/admin/KidsPinReset.tsx")).toContain("admin_reset_kids_pin");
    expect(read("../pages/Admin.tsx")).toContain("<KidsPinReset />");
    expect(read("../contexts/KidsModeContext.tsx")).toContain("kidsPinResetRequired");
  });
});
