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
    for (const s of ["ContactDevelopers", "Your Academy certificate journey", "Plans that grow with you",
      "The Agile Jobseeker", "Quick answers", "Share app", "Latest verified jobs", "Upcoming events"])
      expect(home).toContain(s);
    expect(home).toContain(".limit(5)");
    const more = read("../pages/app/AppMore.tsx");
    expect(more).not.toContain("ContactDevelopers");
    expect(more).not.toContain("bg-gradient-to-br");
    expect(more).toContain("navigation / settings / profile links only");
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
