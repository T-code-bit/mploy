import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("website top banner spacing", () => {
  it("navbar reserves exact header height incl. festive bar", () => {
    const nav = read("src/components/Navbar.tsx");
    expect(nav).toContain("data-site-header-spacer");
    expect(nav).toContain('festive ? "h-[6.5rem]" : "h-[4.5rem]"');
    expect(nav).toContain("overlay");
  });
  it("no page relies on pt-24/pt-20 under fixed navbar", () => {
    for (const f of readdirSync(join(process.cwd(), "src/pages"))) {
      if (!f.endsWith(".tsx")) continue;
      const src = read(`src/pages/${f}`);
      expect(src, f).not.toMatch(/\bpt-(24|20)\b/);
    }
  });
  it("homepage hero overlays, anchors clear header", () => {
    expect(read("src/pages/Index.tsx")).toContain("<Navbar overlay />");
    expect(read("src/index.css")).toContain("scroll-margin-top: 7.5rem");
  });
});
