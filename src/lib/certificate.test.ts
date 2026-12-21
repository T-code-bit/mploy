import { describe, expect, it, vi } from "vitest";
import { generateCertificatePdf, verifyUrl } from "./certificate";

describe("academy certificate", () => {
  it("verification URL carries the unique code", () => {
    expect(verifyUrl("MPL-2026-ABC123")).toBe("https://www.go-mploy.com/verify/MPL-2026-ABC123");
  });

  it("generates a formal portrait A4 certificate", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const doc = await generateCertificatePdf({
      recipientName: "Brian Olela",
      courseTitle: "M-Ploy Skills Academy — Employability Mastery",
      code: "MPL-2026-SAMPLE",
      issuedAt: "2026-12-22T09:00:00+03:00",
      sample: true,
    });
    expect(doc.getNumberOfPages()).toBe(1);
    expect(Math.round(doc.internal.pageSize.getWidth())).toBe(210);
    expect(Math.round(doc.internal.pageSize.getHeight())).toBe(297);
    vi.unstubAllGlobals();
  });
});
