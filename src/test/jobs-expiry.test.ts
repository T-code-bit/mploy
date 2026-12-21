import { describe, it, expect } from "vitest";
import { isJobExpired } from "@/pages/Jobs";

describe("isJobExpired", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  it("is false without a deadline", () => {
    expect(isJobExpired({}, now)).toBe(false);
    expect(isJobExpired({ deadline: null }, now)).toBe(false);
  });
  it("is false before the deadline and true after it", () => {
    expect(isJobExpired({ deadline: "2026-12-22T00:00:00Z" }, now)).toBe(false);
    expect(isJobExpired({ deadline: "2026-12-20T00:00:00Z" }, now)).toBe(true);
  });
});
