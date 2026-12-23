import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildSettingsList,
  PROVIDER_SETTINGS,
} from "../../supabase/functions/_shared/provider-settings";

const readValue = async () => "plain-value";

describe("admin integration settings list", () => {
  it("ignores legacy unknown rows instead of crashing on undefined metadata", async () => {
    const settings = await buildSettingsList(
      [
        { setting_key: "stripe_secret_key", encrypted_value: null, updated_at: "2026-08-22" },
        { setting_key: "gemini_api_key", encrypted_value: "enc", updated_at: "2026-10-13" },
      ],
      readValue,
    );
    expect(settings.find((s) => s.key === "gemini_api_key")).toMatchObject({
      configured: true,
      secret: true,
      value: null,
    });
    expect(settings.some((s) => (s.key as string) === "stripe_secret_key")).toBe(false);
  });

  it("always returns every known setting with defaults when rows are missing", async () => {
    const settings = await buildSettingsList([], readValue);
    expect(settings).toHaveLength(Object.keys(PROVIDER_SETTINGS).length);
    for (const setting of settings) {
      expect(setting.configured).toBe(false);
      expect(setting.updated_at).toBe("");
      expect(setting.value).toBeNull();
      expect(typeof setting.secret).toBe("boolean");
    }
    expect(settings.find((s) => s.key === "openrouter_api_key")?.secret).toBe(true);
    expect(settings.find((s) => s.key === "groq_api_key")?.secret).toBe(true);
  });

  it("handles null rows and only exposes non-secret values", async () => {
    const settings = await buildSettingsList(null, readValue);
    expect(settings.length).toBeGreaterThan(0);
    const withValue = await buildSettingsList(
      [{ setting_key: "ai_provider", encrypted_value: "enc", updated_at: "2026-10-13" }],
      readValue,
    );
    expect(withValue.find((s) => s.key === "ai_provider")?.value).toBe("plain-value");
  });

  it("admin UI exposes a field for every registry setting key", () => {
    // Regression: resend_webhook_secret was in the backend registry but
    // missing from Admin → Integrations, so it could not be saved.
    const admin = readFileSync("src/pages/Admin.tsx", "utf8");
    for (const key of Object.keys(PROVIDER_SETTINGS)) {
      expect(admin).toContain(`key: "${key}"`);
    }
  });

  it("database check constraint allows every registry setting key", () => {
    // Regression: openrouter/groq keys were in the registry and UI but not
    // in the DB constraint, so saving them failed in production.
    const migration = readFileSync(
      "supabase/migrations/20261223010000_resend_webhook_secret.sql",
      "utf8",
    );
    for (const key of Object.keys(PROVIDER_SETTINGS)) {
      expect(migration).toContain(`'${key}'`);
    }
  });
});
