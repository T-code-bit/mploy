-- Marketplace (Kids Hub book shop) — idempotent port of the seller/marketplace
-- schema from drizzle/migrations/0000_kids_center_marketplace_security.sql
-- into supabase/migrations, with audit fixes:
--   * marketplace_catalog no longer exposes seller_phone to anon/authenticated.
--   * seller_accounts: phone is private (owner/admin only); anon gets
--     storefront-safe columns only; signed-in users no longer see every
--     seller row (the old authenticated policy leaked public_phone).
--   * marketplace_enquiries: contact-the-seller without publishing a phone.
--   * marketplace-covers storage bucket (public read, seller-own-folder write).
--   * approval_status ('pending' | 'approved' | 'rejected') alongside the
--     legacy is_approved boolean (kept in sync by the guard trigger).
--   * sellers cannot self-approve, self-certify kid-safe, or change their
--     own account status/plan/fee (guard triggers).
-- Assumes public.has_role(uuid, public.app_role) from earlier migrations.
-- Safe to re-run: every object is created IF NOT EXISTS / OR REPLACE, and
-- policies/triggers are dropped before being recreated.

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ---------------------------------------------------------------------------
-- Seller accounts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.seller_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  store_name text NOT NULL CHECK (char_length(store_name) BETWEEN 2 AND 80),
  -- Private contact number. Despite the legacy column name it is NOT public:
  -- no anon grant, no catalog exposure; only the owner and admins can read it.
  public_phone text NOT NULL,
  city text NOT NULL DEFAULT '',
  delivery_coverage text NOT NULL DEFAULT '',
  bio text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'suspended')),
  launch_plan text NOT NULL DEFAULT 'early_partner_free' CHECK (launch_plan IN ('early_partner_free', 'standard_monthly')),
  future_fee_usd numeric(6,2) NOT NULL DEFAULT 1.00,
  fee_disclosure_accepted_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS seller_accounts_user_id_idx ON public.seller_accounts (user_id);

ALTER TABLE public.seller_accounts ENABLE ROW LEVEL SECURITY;

-- Column-level grants: anon may read storefront-safe columns only (no phone,
-- no user_id, no fee/plan fields). RLS below further limits anon to active
-- storefronts. Authenticated users get table grants but RLS limits rows to
-- their own account (or all rows for admins).
REVOKE ALL ON public.seller_accounts FROM anon;
GRANT SELECT (id, store_name, city, delivery_coverage, bio, status, is_active, created_at)
  ON public.seller_accounts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seller_accounts TO authenticated;
GRANT ALL ON public.seller_accounts TO service_role;

DROP POLICY IF EXISTS "Active seller storefronts are publicly readable" ON public.seller_accounts;
CREATE POLICY "Active seller storefronts are publicly readable"
ON public.seller_accounts FOR SELECT TO anon
USING (status = 'active' AND is_active = true);

DROP POLICY IF EXISTS "Sellers and admins view seller accounts" ON public.seller_accounts;
CREATE POLICY "Sellers and admins view seller accounts"
ON public.seller_accounts FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

DROP POLICY IF EXISTS "Sellers and admins insert seller accounts" ON public.seller_accounts;
CREATE POLICY "Sellers and admins insert seller accounts"
ON public.seller_accounts FOR INSERT TO authenticated
WITH CHECK (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

DROP POLICY IF EXISTS "Sellers and admins update seller accounts" ON public.seller_accounts;
CREATE POLICY "Sellers and admins update seller accounts"
ON public.seller_accounts FOR UPDATE TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
)
WITH CHECK (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

DROP POLICY IF EXISTS "Sellers and admins delete seller accounts" ON public.seller_accounts;
CREATE POLICY "Sellers and admins delete seller accounts"
ON public.seller_accounts FOR DELETE TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

-- Sellers must not be able to un-suspend themselves, change their plan/fee,
-- or rewrite the fee-disclosure acceptance. Admins (and the service role,
-- where auth.uid() is null and has_role is false — so guard only when a
-- signed-in non-admin is acting) may change anything.
CREATE OR REPLACE FUNCTION public.guard_seller_account_controls()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF (select auth.uid()) IS NOT NULL
     AND NOT (select public.has_role((select auth.uid()), 'admin'::public.app_role)) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.status := 'active';
      NEW.launch_plan := 'early_partner_free';
      NEW.future_fee_usd := 1.00;
      NEW.is_active := true;
    ELSE
      IF NEW.user_id IS DISTINCT FROM OLD.user_id
         OR NEW.status IS DISTINCT FROM OLD.status
         OR NEW.launch_plan IS DISTINCT FROM OLD.launch_plan
         OR NEW.future_fee_usd IS DISTINCT FROM OLD.future_fee_usd
         OR NEW.is_active IS DISTINCT FROM OLD.is_active
         OR NEW.fee_disclosure_accepted_at IS DISTINCT FROM OLD.fee_disclosure_accepted_at THEN
        RAISE EXCEPTION 'Seller account status, plan and fee fields can only be changed by administrators';
      END IF;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_seller_account_controls ON public.seller_accounts;
CREATE TRIGGER guard_seller_account_controls
BEFORE INSERT OR UPDATE ON public.seller_accounts
FOR EACH ROW EXECUTE FUNCTION public.guard_seller_account_controls();


-- RLS helper: policies on products/enquiries need to know whether a seller
-- is active, but seller_accounts rows are owner/admin-only for signed-in
-- users (so phones stay private). A narrow SECURITY DEFINER boolean avoids
-- reopening the table just to answer that one question.
CREATE OR REPLACE FUNCTION public.marketplace_seller_is_active(p_seller_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.seller_accounts s
    WHERE s.id = p_seller_id AND s.status = 'active' AND s.is_active = true
  );
$$;
REVOKE ALL ON FUNCTION public.marketplace_seller_is_active(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.marketplace_seller_is_active(uuid) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Marketplace products
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.marketplace_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.seller_accounts(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  author text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  price_kes integer NOT NULL CHECK (price_kes > 0),
  -- Age bracket: easy = 4-8, medium = 9-14, hard = 15-18, all = all ages.
  age_tier text NOT NULL CHECK (age_tier IN ('easy', 'medium', 'hard', 'all')),
  format text NOT NULL DEFAULT 'physical' CHECK (format IN ('physical', 'digital_pdf', 'stationery')),
  cover_url text,
  stock integer NOT NULL DEFAULT 1 CHECK (stock >= 0),
  requested_kids_safe boolean NOT NULL DEFAULT false,
  is_kids_safe boolean NOT NULL DEFAULT false,
  is_approved boolean NOT NULL DEFAULT false,
  approval_status text NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- For databases where the drizzle version of the table already exists.
ALTER TABLE public.marketplace_products
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'pending';
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'marketplace_products_approval_status_check'
      AND conrelid = 'public.marketplace_products'::regclass
  ) THEN
    ALTER TABLE public.marketplace_products
      ADD CONSTRAINT marketplace_products_approval_status_check
      CHECK (approval_status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;
-- Backfill from the legacy boolean (only touches rows still at the default
-- that were previously approved; rejected vs pending was not distinguishable).
UPDATE public.marketplace_products
SET approval_status = 'approved'
WHERE is_approved = true AND approval_status = 'pending';

CREATE INDEX IF NOT EXISTS marketplace_products_catalog_idx
  ON public.marketplace_products (is_active, is_approved, is_kids_safe, age_tier);
CREATE INDEX IF NOT EXISTS marketplace_products_seller_id_idx
  ON public.marketplace_products (seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_products_approval_idx
  ON public.marketplace_products (approval_status, created_at DESC);

ALTER TABLE public.marketplace_products ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.marketplace_products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_products TO authenticated;
GRANT ALL ON public.marketplace_products TO service_role;

DROP POLICY IF EXISTS "Approved listings are public" ON public.marketplace_products;
CREATE POLICY "Approved listings are public"
ON public.marketplace_products FOR SELECT TO anon
USING (
  is_active = true AND is_approved = true
  AND public.marketplace_seller_is_active(seller_id)
);

DROP POLICY IF EXISTS "Owners admins and the public see appropriate listings" ON public.marketplace_products;
CREATE POLICY "Owners admins and the public see appropriate listings"
ON public.marketplace_products FOR SELECT TO authenticated
USING (
  (is_active = true AND is_approved = true
    AND public.marketplace_seller_is_active(seller_id))
  OR EXISTS (SELECT 1 FROM public.seller_accounts s
             WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

DROP POLICY IF EXISTS "Sellers create their own listings" ON public.marketplace_products;
CREATE POLICY "Sellers create their own listings"
ON public.marketplace_products FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.seller_accounts s
          WHERE s.id = seller_id AND s.user_id = (select auth.uid())
            AND s.status = 'active' AND s.is_active = true)
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

DROP POLICY IF EXISTS "Sellers and admins update their own listings" ON public.marketplace_products;
CREATE POLICY "Sellers and admins update their own listings"
ON public.marketplace_products FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.seller_accounts s
          WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.seller_accounts s
          WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

DROP POLICY IF EXISTS "Sellers and admins delete their own listings" ON public.marketplace_products;
CREATE POLICY "Sellers and admins delete their own listings"
ON public.marketplace_products FOR DELETE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.seller_accounts s
          WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

-- Self-approval guard: only admins may approve/reject or certify kid-safe.
-- Also keeps approval_status and is_approved in sync whichever one an
-- admin (or legacy code) writes.
CREATE OR REPLACE FUNCTION public.guard_marketplace_listing_controls()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF (select auth.uid()) IS NOT NULL
     AND NOT (select public.has_role((select auth.uid()), 'admin'::public.app_role)) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_approved := false;
      NEW.is_kids_safe := false;
      NEW.approval_status := 'pending';
    ELSE
      IF NEW.seller_id IS DISTINCT FROM OLD.seller_id THEN
        RAISE EXCEPTION 'Listing seller cannot be changed';
      END IF;
      IF NEW.is_approved IS DISTINCT FROM OLD.is_approved
         OR NEW.is_kids_safe IS DISTINCT FROM OLD.is_kids_safe
         OR NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN
        RAISE EXCEPTION 'Only administrators can approve or certify listings';
      END IF;
    END IF;
  ELSE
    -- Admin / service-role write: keep the two approval fields consistent.
    IF TG_OP = 'UPDATE' AND NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN
      NEW.is_approved := (NEW.approval_status = 'approved');
    ELSIF NEW.is_approved = true AND NEW.approval_status <> 'approved' THEN
      NEW.approval_status := 'approved';
    ELSIF NEW.is_approved = false AND NEW.approval_status = 'approved' THEN
      NEW.approval_status := 'pending';
    END IF;
    IF NEW.approval_status = 'rejected' THEN
      NEW.is_kids_safe := false;
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_marketplace_listing_controls ON public.marketplace_products;
CREATE TRIGGER guard_marketplace_listing_controls
BEFORE INSERT OR UPDATE ON public.marketplace_products
FOR EACH ROW EXECUTE FUNCTION public.guard_marketplace_listing_controls();

-- ---------------------------------------------------------------------------
-- Public catalog view — NO seller phone, NO internal moderation fields.
-- Deliberately NOT security_invoker: the view itself is the public contract
-- (approved + active listings from active sellers, safe columns only), so
-- seller_accounts RLS can stay owner/admin-only for signed-in users.
-- ---------------------------------------------------------------------------
DROP VIEW IF EXISTS public.marketplace_catalog;
CREATE VIEW public.marketplace_catalog AS
SELECT p.id, p.seller_id, p.title, p.author, p.description, p.price_kes,
       p.age_tier, p.format, p.cover_url, p.stock, p.is_kids_safe,
       p.created_at,
       s.store_name, s.city AS seller_city, s.bio AS seller_bio,
       s.delivery_coverage AS seller_delivery_coverage
FROM public.marketplace_products p
JOIN public.seller_accounts s ON s.id = p.seller_id
WHERE p.is_active = true AND p.is_approved = true
  AND s.status = 'active' AND s.is_active = true;
GRANT SELECT ON public.marketplace_catalog TO anon, authenticated;
GRANT ALL ON public.marketplace_catalog TO service_role;

-- ---------------------------------------------------------------------------
-- Enquiries — buyers contact sellers without any phone being published.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.marketplace_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.marketplace_products(id) ON DELETE CASCADE,
  -- Denormalised from the product by trigger; never trusted from the client.
  seller_id uuid NOT NULL REFERENCES public.seller_accounts(id) ON DELETE CASCADE,
  buyer_id uuid NOT NULL,
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 1000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS marketplace_enquiries_seller_idx
  ON public.marketplace_enquiries (seller_id, created_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_enquiries_buyer_idx
  ON public.marketplace_enquiries (buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_enquiries_product_idx
  ON public.marketplace_enquiries (product_id, created_at DESC);

ALTER TABLE public.marketplace_enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.marketplace_enquiries FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.marketplace_enquiries TO authenticated;
GRANT ALL ON public.marketplace_enquiries TO service_role;

DROP POLICY IF EXISTS "Buyers sellers and admins view enquiries" ON public.marketplace_enquiries;
CREATE POLICY "Buyers sellers and admins view enquiries"
ON public.marketplace_enquiries FOR SELECT TO authenticated
USING (
  buyer_id = (select auth.uid())
  OR EXISTS (SELECT 1 FROM public.seller_accounts s
             WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);

DROP POLICY IF EXISTS "Signed-in buyers send enquiries" ON public.marketplace_enquiries;
CREATE POLICY "Signed-in buyers send enquiries"
ON public.marketplace_enquiries FOR INSERT TO authenticated
WITH CHECK (
  buyer_id = (select auth.uid())
  AND EXISTS (SELECT 1 FROM public.marketplace_products p
              WHERE p.id = product_id AND p.is_active = true AND p.is_approved = true
                AND public.marketplace_seller_is_active(p.seller_id))
);

-- Sellers (and admins) manage the status of enquiries about their listings.
-- The guard trigger below stops either side rewriting the message/parties.
DROP POLICY IF EXISTS "Sellers and admins update enquiries" ON public.marketplace_enquiries;
CREATE POLICY "Sellers and admins update enquiries"
ON public.marketplace_enquiries FOR UPDATE TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.seller_accounts s
          WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
)
WITH CHECK (
  EXISTS (SELECT 1 FROM public.seller_accounts s
          WHERE s.id = seller_id AND s.user_id = (select auth.uid()))
  OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
);
-- No DELETE policy for authenticated: enquiries are an audit trail.
-- Admins use the service role / dashboard if removal is ever required.

CREATE OR REPLACE FUNCTION public.guard_marketplace_enquiry()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE v_seller_id uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT seller_id INTO v_seller_id FROM public.marketplace_products WHERE id = NEW.product_id;
    IF v_seller_id IS NULL THEN
      RAISE EXCEPTION 'Listing not found';
    END IF;
    NEW.seller_id := v_seller_id;
    NEW.status := 'new';
    NEW.message := trim(NEW.message);
  ELSE
    IF NEW.product_id IS DISTINCT FROM OLD.product_id
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
       OR NEW.message IS DISTINCT FROM OLD.message THEN
      RAISE EXCEPTION 'Enquiry parties and message cannot be changed';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_marketplace_enquiry ON public.marketplace_enquiries;
CREATE TRIGGER guard_marketplace_enquiry
BEFORE INSERT OR UPDATE ON public.marketplace_enquiries
FOR EACH ROW EXECUTE FUNCTION public.guard_marketplace_enquiry();

-- ---------------------------------------------------------------------------
-- Seller registration RPC (ported from drizzle 0000).
-- p_public_phone is the seller's private contact number; it is stored in
-- public_phone for legacy compatibility but is never exposed publicly.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_seller(
  p_store_name text, p_public_phone text, p_city text,
  p_delivery_coverage text, p_bio text, p_accept_future_fee boolean
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_seller public.seller_accounts;
BEGIN
  IF (select auth.uid()) IS NULL THEN RAISE EXCEPTION 'Sign in to register as a seller'; END IF;
  IF p_accept_future_fee IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Please acknowledge the future monthly platform fee';
  END IF;
  IF length(trim(coalesce(p_store_name, ''))) < 2 OR length(trim(coalesce(p_store_name, ''))) > 80 THEN
    RAISE EXCEPTION 'Store name must be 2 to 80 characters';
  END IF;
  IF length(regexp_replace(coalesce(p_public_phone, ''), '\D', '', 'g')) < 9 THEN
    RAISE EXCEPTION 'Enter a valid seller contact number';
  END IF;
  INSERT INTO public.seller_accounts(
    user_id, store_name, public_phone, city, delivery_coverage, bio, fee_disclosure_accepted_at
  )
  VALUES (
    (select auth.uid()), trim(p_store_name), trim(p_public_phone),
    trim(coalesce(p_city, '')), trim(coalesce(p_delivery_coverage, '')),
    trim(coalesce(p_bio, '')), now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    store_name = excluded.store_name,
    public_phone = excluded.public_phone,
    city = excluded.city,
    delivery_coverage = excluded.delivery_coverage,
    bio = excluded.bio,
    updated_at = now()
  RETURNING * INTO v_seller;
  RETURN jsonb_build_object(
    'id', v_seller.id, 'store_name', v_seller.store_name, 'status', v_seller.status,
    'launch_plan', v_seller.launch_plan,
    'fee_disclosure_accepted_at', v_seller.fee_disclosure_accepted_at
  );
END;
$$;
REVOKE ALL ON FUNCTION public.register_seller(text, text, text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_seller(text, text, text, text, text, boolean)
  TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Book-cover storage bucket: public read; a seller may write only inside
-- their own folder (first path segment = their auth user id).
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'marketplace-covers', 'marketplace-covers', true, 2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Marketplace covers are publicly readable" ON storage.objects;
CREATE POLICY "Marketplace covers are publicly readable"
ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'marketplace-covers');

DROP POLICY IF EXISTS "Sellers upload their own covers" ON storage.objects;
CREATE POLICY "Sellers upload their own covers"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'marketplace-covers'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
  AND EXISTS (SELECT 1 FROM public.seller_accounts s
              WHERE s.user_id = (select auth.uid())
                AND s.status = 'active' AND s.is_active = true)
);

DROP POLICY IF EXISTS "Sellers update their own covers" ON storage.objects;
CREATE POLICY "Sellers update their own covers"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'marketplace-covers'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
)
WITH CHECK (
  bucket_id = 'marketplace-covers'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);

DROP POLICY IF EXISTS "Sellers delete their own covers" ON storage.objects;
CREATE POLICY "Sellers delete their own covers"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'marketplace-covers'
  AND (storage.foldername(name))[1] = (select auth.uid())::text
);
