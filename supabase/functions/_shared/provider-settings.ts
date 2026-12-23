export const PROVIDER_SETTINGS = {
  resend_api_key: { secret: true },
  resend_from_email: { secret: false },
  resend_webhook_secret: { secret: true },
  paystack_secret_key: { secret: true },
  recaptcha_secret_key: { secret: true },
  ai_provider: { secret: false },
  openai_api_key: { secret: true },
  openai_model: { secret: false },
  gemini_api_key: { secret: true },
  gemini_model: { secret: false },
  openrouter_api_key: { secret: true },
  openrouter_model: { secret: false },
  groq_api_key: { secret: true },
  groq_model: { secret: false },
  google_client_id: { secret: false },
  google_client_secret: { secret: true },
  google_allowed_origins: { secret: false },
  app_url: { secret: false },
} as const

export type ProviderSettingKey = keyof typeof PROVIDER_SETTINGS

export interface StoredSettingRow {
  setting_key: string
  encrypted_value: string | null
  updated_at: string | null
}

export interface ListedSetting {
  key: ProviderSettingKey
  configured: boolean
  updated_at: string
  value: string | null
  secret: boolean
}

export const isProviderSettingKey = (value: unknown): value is ProviderSettingKey =>
  typeof value === "string" && value in PROVIDER_SETTINGS

/**
 * Build the complete settings list for the admin UI.
 * Unknown/legacy rows in the database (e.g. a removed provider's key) are
 * ignored instead of crashing, and every known setting is always present
 * with defaults so the frontend never dereferences undefined.
 */
export async function buildSettingsList(
  rows: StoredSettingRow[] | null | undefined,
  readValue: (key: ProviderSettingKey) => Promise<string | null>,
): Promise<ListedSetting[]> {
  const byKey = new Map<ProviderSettingKey, StoredSettingRow>()
  for (const row of rows ?? []) {
    if (row && isProviderSettingKey(row.setting_key)) byKey.set(row.setting_key, row)
  }
  return Promise.all(
    (Object.keys(PROVIDER_SETTINGS) as ProviderSettingKey[]).map(async (key) => {
      const metadata = PROVIDER_SETTINGS[key]
      const row = byKey.get(key)
      const value = !metadata.secret && row?.encrypted_value
        ? await readValue(key).catch(() => null)
        : null
      return {
        key,
        configured: Boolean(row?.encrypted_value),
        updated_at: row?.updated_at ?? "",
        value: typeof value === "string" ? value : null,
        secret: metadata.secret,
      }
    }),
  )
}
