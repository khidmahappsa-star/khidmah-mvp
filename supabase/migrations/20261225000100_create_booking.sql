CREATE OR REPLACE FUNCTION public.create_booking(
  p_service_id uuid,
  p_scheduled_at timestamptz,
  p_terms_version text,
  p_terms_accepted boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_customer_id uuid := auth.uid();
  v_service public.services%ROWTYPE;
  v_settings public.financial_settings%ROWTYPE;
  v_provider_type text;
  v_booking_id uuid;
BEGIN
  IF v_customer_id IS NULL THEN
    RAISE EXCEPTION 'Login required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.account_profiles
    WHERE id = v_customer_id
    AND role = 'customer'
  ) THEN
    RAISE EXCEPTION 'Customer account required';
  END IF;

  IF p_terms_accepted IS DISTINCT FROM true
    OR NULLIF(trim(p_terms_version), '') IS NULL THEN
    RAISE EXCEPTION 'Accept terms first';
  END IF;

  IF p_scheduled_at IS NULL
    OR p_scheduled_at <= now() THEN
    RAISE EXCEPTION 'Invalid booking date';
  END IF;

  SELECT * INTO v_service
  FROM public.services
  WHERE id = p_service_id
  AND is_available = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service unavailable';
  END IF;

  IF v_service.provider_id = v_customer_id THEN
    RAISE EXCEPTION 'Cannot book own service';
  END IF;

  SELECT provider_type INTO v_provider_type
  FROM public.account_profiles
  WHERE id = v_service.provider_id;

  SELECT * INTO v_settings
  FROM public.financial_settings
  WHERE provider_type = v_provider_type;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Financial settings missing';
  END IF;

  IF v_service.price IS NULL
    OR v_service.price <= 0
    OR v_service.price < v_settings.deposit_amount THEN
    RAISE EXCEPTION 'Invalid service price';
  END IF;

  INSERT INTO public.bookings (
    customer_id,
    provider_id,
    service_id,
    provider_type,
    total_amount,
    deposit_amount,
    commission_percent,
    cancellation_fee_percent,
    cancellation_platform_share,
    payout_schedule,
    scheduled_at,
    status,
    terms_version,
    terms_accepted_at
  )
  VALUES (
    v_customer_id,
    v_service.provider_id,
    p_service_id,
    v_provider_type,
    v_service.price,
    v_settings.deposit_amount,
    v_settings.commission_percent,
    v_settings.cancellation_fee_percent,
    v_settings.cancellation_platform_share,
    v_settings.payout_schedule,
    p_scheduled_at,
    'pending',
    p_terms_version,
    now()
  )
  RETURNING id INTO v_booking_id;

  RETURN v_booking_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking(
  uuid, timestamptz, text, boolean
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_booking(
  uuid, timestamptz, text, boolean
) TO authenticated;