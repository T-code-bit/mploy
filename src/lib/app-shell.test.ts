import { describe, it, expect } from "vitest";
import { compareVersions, DEFAULT_PREFS } from "./app-shell";

describe("app update version compare", () => {
  it("detects newer releases", () => {
    expect(compareVersions("1.1.0", "1.0.0")).toBeGreaterThan(0);
    expect(compareVersions("1.1.0", "1.1.0")).toBe(0);
    expect(compareVersions("1.0.9", "1.1.0")).toBeLessThan(0);
    expect(compareVersions("2.0", "1.9.9")).toBeGreaterThan(0);
  });
  it("reminders are opt-in by default", () => {
    expect(DEFAULT_PREFS.academyReminders).toBe(false);
    expect(DEFAULT_PREFS.jobAlerts).toBe(false);
  });
});
