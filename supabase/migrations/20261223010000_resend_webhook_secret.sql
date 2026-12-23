-- Allow admins to save the Resend inbound webhook signing secret.
ALTER TABLE public.integration_settings
  DROP CONSTRAINT IF EXISTS integration_settings_setting_key_check;
ALTER TABLE public.integration_settings
  ADD CONSTRAINT integration_settings_setting_key_check
  CHECK (setting_key IN (
    'resend_api_key','resend_from_email','resend_webhook_secret','stripe_secret_key',
    'paystack_secret_key','recaptcha_secret_key','ai_provider','openai_api_key','openai_model',
    'gemini_api_key','gemini_model','openrouter_api_key','openrouter_model','groq_api_key',
    'groq_model','google_client_id','google_client_secret','google_allowed_origins','app_url'
  ));
INSERT INTO public.integration_settings (setting_key) VALUES ('resend_webhook_secret')
ON CONFLICT (setting_key) DO NOTHING;
