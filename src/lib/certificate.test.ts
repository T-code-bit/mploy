import { describe, expect, it } from "vitest";
import { verifyUrl } from "./certificate";

describe("academy certificate", () => {
  it("verification URL carries the unique code", () => {
    expect(verifyUrl("MPL-2026-ABC123")).toBe("https://www.go-mploy.com/verify/MPL-2026-ABC123");
  });
});
