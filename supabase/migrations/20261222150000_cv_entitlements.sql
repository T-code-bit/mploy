-- CV entitlements (Brian's rules, 2026-12-22):
--  * One-time KES 10 CV payment per account grants up to 10 CV builds.
--    Existing users who already paid get the same 10 (minus exports done).
--  * Uploading an existing CV for AI revamp costs KES 5 per revamp.
-- Counters are server-only: clients read their own row, never write.

CREATE TABLE IF NOT EXISTS public.cv_entitlements (
  user_id UUID PRIMARY KEY,
  builds_allowed INTEGER NOT NULL DEFAULT 0 CHECK (builds_allowed >= 0),
  builds_used INTEGER NOT NULL DEFAULT 0 CHECK (builds_used >= 0),
  revamps_allowed INTEGER NOT NULL DEFAULT 0 CHECK (revamps_allowed >= 0),
  revamps_used INTEGER NOT NULL DEFAULT 0 CHECK (revamps_used >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.cv_entitlements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own CV entitlements" ON public.cv_entitlements;
CREATE POLICY "Users can view their own CV entitlements"
  ON public.cv_entitlements FOR SELECT
  USING ((select auth.uid()) = user_id);
REVOKE ALL ON public.cv_entitlements FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.cv_entitlements TO authenticated;
GRANT ALL ON public.cv_entitlements TO service_role;

DROP TRIGGER IF EXISTS update_cv_entitlements_updated_at ON public.cv_entitlements;
CREATE TRIGGER update_cv_entitlements_updated_at
  BEFORE UPDATE ON public.cv_entitlements
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Allow the KES 5 revamp product in M-Pesa payments.
ALTER TABLE public.mpesa_payments
  DROP CONSTRAINT IF EXISTS mpesa_payments_tier_check;
ALTER TABLE public.mpesa_payments
  ADD CONSTRAINT mpesa_payments_tier_check
  CHECK (tier IN ('basic', 'premium', 'cv_export', 'cv_revamp'));

-- Grant helpers (service role only, called from payment callbacks/verify).
CREATE OR REPLACE FUNCTION public.grant_cv_builds(p_user_id UUID, p_count INTEGER DEFAULT 10)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.cv_entitlements (user_id, builds_allowed)
  VALUES (p_user_id, p_count)
  ON CONFLICT (user_id) DO UPDATE
    SET builds_allowed = public.cv_entitlements.builds_allowed + EXCLUDED.builds_allowed;
END; $$;

CREATE OR REPLACE FUNCTION public.grant_cv_revamp(p_user_id UUID, p_count INTEGER DEFAULT 1)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.cv_entitlements (user_id, revamps_allowed)
  VALUES (p_user_id, p_count)
  ON CONFLICT (user_id) DO UPDATE
    SET revamps_allowed = public.cv_entitlements.revamps_allowed + EXCLUDED.revamps_allowed;
END; $$;

-- Consume one build/revamp atomically; returns remaining, or -1 if none.
CREATE OR REPLACE FUNCTION public.consume_cv_build(p_user_id UUID)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE remaining INTEGER;
BEGIN
  UPDATE public.cv_entitlements
     SET builds_used = builds_used + 1
   WHERE user_id = p_user_id AND builds_used < builds_allowed
  RETURNING builds_allowed - builds_used INTO remaining;
  RETURN COALESCE(remaining, -1);
END; $$;

CREATE OR REPLACE FUNCTION public.consume_cv_revamp(p_user_id UUID)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE remaining INTEGER;
BEGIN
  UPDATE public.cv_entitlements
     SET revamps_used = revamps_used + 1
   WHERE user_id = p_user_id AND revamps_used < revamps_allowed
  RETURNING revamps_allowed - revamps_used INTO remaining;
  RETURN COALESCE(remaining, -1);
END; $$;

REVOKE ALL ON FUNCTION public.grant_cv_builds(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.grant_cv_revamp(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_cv_build(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_cv_revamp(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_cv_builds(UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.grant_cv_revamp(UUID, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_cv_build(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_cv_revamp(UUID) TO service_role;

-- Backfill: anyone who already paid KES 10 (Paystack or M-Pesa) gets
-- 10 builds total, minus CVs already exported.
INSERT INTO public.cv_entitlements (user_id, builds_allowed, builds_used)
SELECT p.user_id, 10,
       LEAST(10, COUNT(*) FILTER (WHERE p.status = 'exported'))
FROM public.cv_export_purchases p
WHERE p.status IN ('verified', 'exported')
GROUP BY p.user_id
ON CONFLICT (user_id) DO UPDATE
  SET builds_allowed = GREATEST(public.cv_entitlements.builds_allowed, 10),
      builds_used = GREATEST(public.cv_entitlements.builds_used, EXCLUDED.builds_used);

-- M-Pesa callback: cv_export grants 10 builds, cv_revamp grants 1 revamp.
-- (Replaces the function from 20261222143000, preserving subscription logic.)
CREATE OR REPLACE FUNCTION public.apply_mpesa_payment_success(
  p_checkout_request_id TEXT,
  p_mpesa_receipt TEXT,
  p_amount_kes INTEGER,
  p_phone TEXT,
  p_raw_callback JSONB DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  payment public.mpesa_payments%ROWTYPE;
  current_row public.paystack_subscribers%ROWTYPE;
  new_period_end TIMESTAMPTZ;
BEGIN
  SELECT * INTO payment
  FROM public.mpesa_payments
  WHERE checkout_request_id = p_checkout_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN 'unmatched';
  END IF;

  IF payment.status = 'success' THEN
    RETURN 'already_applied';
  END IF;

  IF payment.amount_kes <> p_amount_kes OR payment.phone <> p_phone THEN
    RETURN 'mismatch';
  END IF;

  UPDATE public.mpesa_payments
  SET status = 'success',
      mpesa_receipt = p_mpesa_receipt,
      result_code = 0,
      result_desc = 'The service request is processed successfully.',
      raw_callback = COALESCE(p_raw_callback, raw_callback),
      completed_at = now()
  WHERE id = payment.id;

  -- CV build pack: KES 10 grants up to 10 builds, no subscription change.
  IF payment.tier = 'cv_export' THEN
    INSERT INTO public.cv_export_purchases (
      user_id, email, reference, amount, currency, status, provider_paid_at
    )
    VALUES (
      payment.user_id, lower(payment.email), p_mpesa_receipt, 1000, 'KES',
      'verified', now()
    )
    ON CONFLICT (reference) DO NOTHING;
    PERFORM public.grant_cv_builds(payment.user_id, 10);
    RETURN 'applied';
  END IF;

  -- AI CV revamp: KES 5 grants one revamp credit.
  IF payment.tier = 'cv_revamp' THEN
    PERFORM public.grant_cv_revamp(payment.user_id, 1);
    RETURN 'applied';
  END IF;

  SELECT * INTO current_row
  FROM public.paystack_subscribers
  WHERE user_id = payment.user_id
  FOR UPDATE;

  IF FOUND
     AND current_row.status = 'active'
     AND current_row.current_period_end IS NOT NULL
     AND current_row.current_period_end > now()
     AND current_row.tier = payment.tier THEN
    new_period_end := current_row.current_period_end + INTERVAL '30 days';
  ELSE
    new_period_end := now() + INTERVAL '30 days';
  END IF;

  INSERT INTO public.paystack_subscribers (
    user_id, email, tier, status, current_period_end, transaction_reference
  )
  VALUES (
    payment.user_id, lower(payment.email), payment.tier, 'active',
    new_period_end, p_mpesa_receipt
  )
  ON CONFLICT (user_id) DO UPDATE
  SET email = EXCLUDED.email,
      tier = EXCLUDED.tier,
      status = 'active',
      current_period_end = EXCLUDED.current_period_end,
      transaction_reference = EXCLUDED.transaction_reference;

  RETURN 'applied';
END;
$$;

REVOKE ALL ON FUNCTION public.apply_mpesa_payment_success(TEXT, TEXT, INTEGER, TEXT, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_mpesa_payment_success(TEXT, TEXT, INTEGER, TEXT, JSONB)
  TO service_role;
