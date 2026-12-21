import { describe, it, expect } from "vitest";
import { SUBSCRIPTION_TIERS } from "@/lib/subscription";

describe("SUBSCRIPTION_TIERS honesty", () => {
  it("prices match the published KES tiers", () => {
    expect(SUBSCRIPTION_TIERS.free.price).toBe("KES 0");
    expect(SUBSCRIPTION_TIERS.basic.price).toBe("KES 999");
    expect(SUBSCRIPTION_TIERS.premium.price).toBe("KES 1,999");
  });

  it("unbuilt premium features are marked coming soon or absent", () => {
    const premium = SUBSCRIPTION_TIERS.premium.features.join(" ").toLowerCase();
    for (const feature of ["cv review", "mock interview"]) {
      if (premium.includes(feature)) {
        expect(premium).toContain(`${feature} & feedback (coming soon)`.split(" &")[0]);
        expect(SUBSCRIPTION_TIERS.premium.features.some(
          (f) => f.toLowerCase().includes(feature) && f.toLowerCase().includes("coming soon"),
        )).toBe(true);
      }
    }
    expect(premium).not.toContain("linkedin");
    expect(premium).not.toContain("coaching");
    expect(premium).not.toContain("featured");
    expect(premium).not.toContain("daily");
  });

  it("job alerts are not sold as a current feature", () => {
    for (const tier of Object.values(SUBSCRIPTION_TIERS)) {
      for (const feature of tier.features) {
        if (feature.toLowerCase().includes("job alerts")) {
          expect(feature.toLowerCase()).toContain("coming soon");
        }
      }
    }
  });

  it("academy allowances match the gating used by the Academy page", () => {
    expect(SUBSCRIPTION_TIERS.free.limits.academyLessons).toBe(3);
    expect(SUBSCRIPTION_TIERS.basic.limits.academyLessons).toBe(10);
    expect(SUBSCRIPTION_TIERS.premium.limits.academyLessons).toBe(Infinity);
  });

  it("academy copy describes first-N-total gating, not a monthly allowance", () => {
    // Gating unlocks the first N lessons in catalogue order with no
    // monthly reset, so plan copy must never promise lessons per month.
    for (const tier of Object.values(SUBSCRIPTION_TIERS)) {
      const features = tier.features.join(" ").toLowerCase();
      expect(features).not.toContain("lessons/month");
      expect(features).not.toContain("lessons per month");
    }
    expect(SUBSCRIPTION_TIERS.free.features).toContain("First 3 Academy lessons");
    expect(SUBSCRIPTION_TIERS.basic.features).toContain("First 10 Academy lessons unlocked");
    expect(SUBSCRIPTION_TIERS.premium.features).toContain("All Academy lessons (36, across 8 courses)");
  });
});
