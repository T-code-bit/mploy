-- M-Pesa STK Push for the KES 10 CV export (in addition to Basic/Premium
-- subscriptions). A successful cv_export payment creates a verified
-- cv_export_purchases row (reference = M-Pesa receipt, amount = 1000
-- minor units = KES 10) that the existing complete-cv-export flow then
-- finalizes after the PDF downloads. It never touches subscriptions.

ALTER TABLE public.mpesa_payments
  DROP CONSTRAINT IF EXISTS mpesa_payments_tier_check;
ALTER TABLE public.mpesa_payments
  ADD CONSTRAINT mpesa_payments_tier_check
  CHECK (tier IN ('basic', 'premium', 'cv_export'));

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

  -- CV export: unlock one CV build/export, no subscription change.
  IF payment.tier = 'cv_export' THEN
    INSERT INTO public.cv_export_purchases (
      user_id, email, reference, amount, currency, status, provider_paid_at
    )
    VALUES (
      payment.user_id, lower(payment.email), p_mpesa_receipt, 1000, 'KES',
      'verified', now()
    )
    ON CONFLICT (reference) DO NOTHING;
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
