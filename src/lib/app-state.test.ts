import { describe, expect, it } from "vitest";
import { isRestorableRoute } from "./app-state";
describe("last-route restoration safety", () => {
  it("restores normal app routes", () => {
    expect(isRestorableRoute("/jobs")).toBe(true);
    expect(isRestorableRoute("/shop")).toBe(true);
    expect(isRestorableRoute("/app/settings")).toBe(true);
  });
  it("never restores auth/admin/kids", () => {
    expect(isRestorableRoute("/kids")).toBe(false);
    expect(isRestorableRoute("/kids/parent")).toBe(false);
    expect(isRestorableRoute("/admin")).toBe(false);
    expect(isRestorableRoute("/auth")).toBe(false);
  });
});
