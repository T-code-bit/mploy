import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
describe("kids animation, no mascot (v1.4.4)", () => {
  it("mascot removed from home hero, animated hero/chips/counters kept", () => {
    const home = read("../pages/app/AppHome.tsx");
    expect(home).not.toContain("MployMascot"); expect(home).not.toMatch(/jerry/i);
    expect(home).toContain("AnimatedCount"); expect(home).toContain("app-hero-chip");
    expect(home).toContain("Stop"); expect(existsSync(new URL("../components/app/MployMascot.tsx", import.meta.url))).toBe(false);
  });
  it("kids playground interactive + reduced motion guards in css", () => {
    expect(read("../components/kids/KidsPlayground.tsx")).toContain("kids-confetti");
    expect(read("../pages/kids/KidsHub.tsx")).toContain("<KidsPlayground />");
    const css = read("../index.css");
    expect(css).not.toContain("mascot-");
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.kids-play-item/);
  });
});
describe("website white background", () => {
  it("root background is white and dark mode is app-only", () => {
    expect(read("../index.css")).toContain("--background: 0 0% 100%;");
    const main = read("../main.tsx");
    expect(main).toContain("dark mode is app-only");
    expect(main).toContain('classList.remove("dark")');
  });
});
