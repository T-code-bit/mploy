-- M-Pesa Daraja STK Push payments (Till / Buy Goods).
-- One row per STK attempt. Only the service role (Edge Functions) writes;
-- users can read their own payment history. Activation of a paid tier
-- happens exclusively through apply_mpesa_payment_success(), called by
-- the mpesa-callback Edge Function after Safaricom confirms payment.

CREATE TABLE IF NOT EXISTS public.mpesa_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('basic', 'premium')),
  amount_kes INTEGER NOT NULL CHECK (amount_kes > 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'success', 'failed', 'cancelled', 'timeout')),
  merchant_request_id TEXT,
  checkout_request_id TEXT UNIQUE,
  mpesa_receipt TEXT UNIQUE,
  result_code INTEGER,
  result_desc TEXT,
  account_reference TEXT NOT NULL,
  raw_callback JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS mpesa_payments_user_idx
  ON public.mpesa_payments (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS mpesa_payments_status_idx
  ON public.mpesa_payments (status, created_at DESC);

ALTER TABLE public.mpesa_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own M-Pesa payments" ON public.mpesa_payments;
CREATE POLICY "Users can view their own M-Pesa payments"
  ON public.mpesa_payments FOR SELECT
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Admins can view all M-Pesa payments" ON public.mpesa_payments;
CREATE POLICY "Admins can view all M-Pesa payments"
  ON public.mpesa_payments FOR SELECT
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role));

-- No INSERT/UPDATE/DELETE for anon/authenticated: Edge Functions use the
-- service role, which bypasses RLS. A client can never mark itself paid.
REVOKE ALL ON public.mpesa_payments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.mpesa_payments TO authenticated;
GRANT ALL ON public.mpesa_payments TO service_role;

DROP TRIGGER IF EXISTS update_mpesa_payments_updated_at ON public.mpesa_payments;
CREATE TRIGGER update_mpesa_payments_updated_at
  BEFORE UPDATE ON public.mpesa_payments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Atomically confirm an STK payment and activate/extend the paid tier.
-- Idempotent: a duplicate Safaricom callback returns 'already_applied'
-- and never extends the period twice. Amount and phone must match the
-- original STK request exactly, so a callback cannot upgrade a cheaper
-- or different payment.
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

  SELECT * INTO current_row
  FROM public.paystack_subscribers
  WHERE user_id = payment.user_id
  FOR UPDATE;

  -- Extend from the existing period end when renewing the same/higher
  -- tier while still active; otherwise start a fresh 30-day month.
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
