-- Seller opt-in public WhatsApp ordering.
-- Default OFF for every seller. The private contact number (public_phone)
-- stays private; a separate whatsapp_order_number is exposed through the
-- catalog view ONLY when the seller has explicitly opted in. Turning the
-- toggle off immediately removes the number from the catalog.

ALTER TABLE public.seller_accounts
  ADD COLUMN IF NOT EXISTS whatsapp_order_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS whatsapp_order_number text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'seller_accounts_whatsapp_number_format'
      AND conrelid = 'public.seller_accounts'::regclass
  ) THEN
    ALTER TABLE public.seller_accounts
      ADD CONSTRAINT seller_accounts_whatsapp_number_format
      CHECK (whatsapp_order_number IS NULL
             OR whatsapp_order_number ~ '^[0-9]{9,15}$');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'seller_accounts_whatsapp_enabled_needs_number'
      AND conrelid = 'public.seller_accounts'::regclass
  ) THEN
    ALTER TABLE public.seller_accounts
      ADD CONSTRAINT seller_accounts_whatsapp_enabled_needs_number
      CHECK (whatsapp_order_enabled = false OR whatsapp_order_number IS NOT NULL);
  END IF;
END $$;

-- Catalog: expose the WhatsApp number only for opted-in sellers.
DROP VIEW IF EXISTS public.marketplace_catalog;
CREATE VIEW public.marketplace_catalog AS
SELECT p.id, p.seller_id, p.title, p.author, p.description, p.price_kes,
       p.age_tier, p.format, p.cover_url, p.stock, p.is_kids_safe,
       p.created_at,
       s.store_name, s.city AS seller_city, s.bio AS seller_bio,
       s.delivery_coverage AS seller_delivery_coverage,
       CASE WHEN s.whatsapp_order_enabled THEN s.whatsapp_order_number
            ELSE NULL END AS seller_whatsapp_number
FROM public.marketplace_products p
JOIN public.seller_accounts s ON s.id = p.seller_id
WHERE p.is_active = true AND p.is_approved = true
  AND s.status = 'active' AND s.is_active = true;
GRANT SELECT ON public.marketplace_catalog TO anon, authenticated;
GRANT ALL ON public.marketplace_catalog TO service_role;
