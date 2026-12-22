import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
describe("original mascot + kids animation (v1.4.2)", () => {
  it("mascot is original Jerry, leaning/pointing/waving/blinking, tap bubble, no Disney naming", () => {
    const m = read("../components/app/MployMascot.tsx");
    expect(m).toContain("Jerry"); expect(m).not.toMatch(/mickey|disney|tom.{0,3}jerry/i);
    expect(m).toContain("mascot-wave"); expect(m).toContain("mascot-eyes");
    expect(m).toContain("mascot-bubble");
    const home = read("../pages/app/AppHome.tsx");
    expect(home).toContain("<MployMascot />"); expect(home).toContain("AnimatedCount");
  });
  it("kids playground interactive + reduced motion guards in css", () => {
    expect(read("../components/kids/KidsPlayground.tsx")).toContain("kids-confetti");
    expect(read("../pages/kids/KidsHub.tsx")).toContain("<KidsPlayground />");
    const css = read("../index.css");
    expect(css).toContain("@keyframes mascot-bounce");
    expect(css).toMatch(/prefers-reduced-motion:reduce\)\{\.mascot-svg/);
  });
});
