BEGIN;

ALTER TABLE public.bookings
ADD COLUMN IF NOT EXISTS location text,
ADD COLUMN IF NOT EXISTS notes text;

CREATE OR REPLACE FUNCTION public.create_booking(
    p_service_id uuid,
    p_scheduled_at timestamptz,
    p_terms_version text,
    p_terms_accepted boolean,
    p_location text,
    p_notes text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_booking_id uuid;
BEGIN
    IF NULLIF(trim(p_location), '') IS NULL THEN
        RAISE EXCEPTION 'Location required';
    END IF;

    v_booking_id := public.create_booking(
        p_service_id,
        p_scheduled_at,
        p_terms_version,
        p_terms_accepted
    );

    UPDATE public.bookings
    SET location = trim(p_location),
        notes = p_notes
    WHERE id = v_booking_id
      AND customer_id = auth.uid();

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Booking update failed';
    END IF;

    RETURN v_booking_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking(
    uuid, timestamptz, text, boolean, text, text
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_booking(
    uuid, timestamptz, text, boolean, text, text
) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.create_booking(
    uuid, timestamptz, text, boolean
) FROM PUBLIC, anon, authenticated;

COMMIT;