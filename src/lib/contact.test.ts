import { describe, expect, it } from "vitest";
import { CONTACT_PHONE_TEL, CONTACT_WHATSAPP_URL, CONTACT_EMAIL_URL } from "./contact";
describe("developer contact", () => {
  it("uses the CTO number for call and WhatsApp", () => {
    expect(CONTACT_PHONE_TEL).toBe("tel:+254793264418");
    expect(CONTACT_WHATSAPP_URL).toContain("wa.me/254793264418");
    expect(CONTACT_EMAIL_URL).toContain("info@go-mploy.com");
  });
});
