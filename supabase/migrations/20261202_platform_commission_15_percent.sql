-- Fountain Ride: standard marketplace commission of 15%.
-- Do not alter historical settlement records.
BEGIN;
ALTER TABLE public.driver_applications ALTER COLUMN commission_rate SET DEFAULT 15;
UPDATE public.driver_applications SET commission_rate = 15 WHERE commission_rate IS NOT DISTINCT FROM 10;
ALTER TABLE public.vehicle_hire_earnings ALTER COLUMN commission_percent SET DEFAULT 15;
CREATE OR REPLACE FUNCTION public.confirm_driver_hire_bank_transfer(p_report_id uuid, p_verified_amount numeric, p_bank_credit_reference text, p_job_start_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$

DECLARE
  v_request_id uuid;
  v_request public.driver_hire_requests%ROWTYPE;
  v_report public.driver_hire_bank_transfer_reports%ROWTYPE;
  v_agreement public.driver_hire_agreements%ROWTYPE;

  v_commission_rate numeric;
  v_amount numeric;
  v_platform_fee numeric;
  v_driver_net numeric;

  v_reference text;
  v_payment_id uuid;
  v_now timestamptz := now();

BEGIN

  -- Only the trusted server service role can settle.
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Unauthorized bank settlement';
  END IF;

  IF p_report_id IS NULL
     OR p_verified_amount IS NULL
     OR p_verified_amount <= 0
     OR p_verified_amount <> round(p_verified_amount, 2)
     OR p_job_start_pin IS NULL
     OR p_job_start_pin !~ '^[0-9]{4}$'
  THEN
    RAISE EXCEPTION 'Invalid settlement parameters';
  END IF;

  v_reference :=
    pg_catalog.btrim(
      coalesce(p_bank_credit_reference, '')
    );

  IF pg_catalog.length(v_reference) < 4
     OR pg_catalog.length(v_reference) > 160
  THEN
    RAISE EXCEPTION 'Invalid bank statement reference';
  END IF;

  v_amount := p_verified_amount;

  -- Find the booking ID without locking first.
  SELECT driver_hire_request_id
  INTO v_request_id
  FROM public.driver_hire_bank_transfer_reports
  WHERE id = p_report_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bank transfer report not found';
  END IF;

  -- Lock booking first, matching the Paystack
  -- settlement function's locking order.
  SELECT *
  INTO v_request
  FROM public.driver_hire_requests
  WHERE id = v_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Driver Hire booking not found';
  END IF;

  -- Lock the customer payment report.
  SELECT *
  INTO v_report
  FROM public.driver_hire_bank_transfer_reports
  WHERE id = p_report_id
    AND driver_hire_request_id = v_request.id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment report mismatch';
  END IF;

  -- Safe retry of a previously verified report.
  IF v_report.status = 'verified' THEN

    IF v_report.verified_amount
         IS DISTINCT FROM v_amount
       OR pg_catalog.lower(
         pg_catalog.btrim(
           coalesce(
             v_report.bank_credit_reference, ''
           )
         )
       ) <> pg_catalog.lower(v_reference)
    THEN
      RAISE EXCEPTION
        'Previously verified payment details differ';
    END IF;

    SELECT id
    INTO v_payment_id
    FROM public.driver_hire_payments
    WHERE driver_hire_request_id = v_request.id
      AND provider = 'bank_transfer'
      AND provider_reference = v_reference
      AND status = 'paid'
      AND gross_amount = v_amount
    LIMIT 1;

    IF v_payment_id IS NULL THEN
      RAISE EXCEPTION
        'Verified report has no matching paid payment';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.driver_hire_earnings
      WHERE driver_hire_request_id = v_request.id
        AND payment_id = v_payment_id
    ) THEN
      RAISE EXCEPTION
        'Verified report has no matching driver earning';
    END IF;

    RETURN pg_catalog.jsonb_build_object(
      'ok', true,
      'alreadyVerified', true,
      'requestId', v_request.id,
      'paymentId', v_payment_id
    );
  END IF;

  IF v_report.status <> 'reported' THEN
    RAISE EXCEPTION
      'This payment report is not awaiting verification';
  END IF;

  IF v_request.status <> 'awaiting_payment' THEN
    RAISE EXCEPTION
      'Booking is not awaiting payment';
  END IF;

  IF pg_catalog.upper(v_request.currency) <> 'NGN' THEN
    RAISE EXCEPTION 'Unsupported booking currency';
  END IF;

  IF v_request.accepted_offer_id IS NULL
     OR v_request.selected_driver_application_id IS NULL
  THEN
    RAISE EXCEPTION 'Booking has no accepted driver';
  END IF;

  IF v_request.job_start_pin_used_at IS NOT NULL THEN
    RAISE EXCEPTION
      'Booking already has job-start activity';
  END IF;

  -- There must be exactly one agreed quotation.
  IF (
    SELECT pg_catalog.count(*)
    FROM public.driver_hire_agreements
    WHERE driver_hire_request_id = v_request.id
  ) <> 1 THEN
    RAISE EXCEPTION
      'Driver Hire agreement is missing or ambiguous';
  END IF;

  SELECT *
  INTO v_agreement
  FROM public.driver_hire_agreements
  WHERE driver_hire_request_id = v_request.id
  FOR SHARE;

  IF v_agreement.accepted_offer_id
       IS DISTINCT FROM v_request.accepted_offer_id
     OR v_agreement.driver_application_id
       IS DISTINCT FROM v_request.selected_driver_application_id
  THEN
    RAISE EXCEPTION
      'Booking and accepted agreement do not match';
  END IF;

  IF v_agreement.agreed_amount
       IS DISTINCT FROM v_amount
  THEN
    RAISE EXCEPTION
      'Verified bank amount does not match agreed fare';
  END IF;

  IF v_request.agreed_fare IS NOT NULL
     AND v_request.agreed_fare
       IS DISTINCT FROM v_amount
  THEN
    RAISE EXCEPTION
      'Booking fare does not match agreement';
  END IF;

  -- Never settle if any online payment is
  -- pending or paid, or an earning already exists.
  IF EXISTS (
    SELECT 1
    FROM public.driver_hire_payments
    WHERE driver_hire_request_id = v_request.id
      AND status IN ('pending', 'paid')
  ) THEN
    RAISE EXCEPTION
      'An existing payment requires reconciliation';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.driver_hire_earnings
    WHERE driver_hire_request_id = v_request.id
  ) THEN
    RAISE EXCEPTION
      'Driver earning already exists for booking';
  END IF;

  -- Use the same commission source as Paystack.
  SELECT commission_rate
  INTO v_commission_rate
  FROM public.driver_applications
  WHERE id = v_agreement.driver_application_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Driver application not found';
  END IF;

  v_commission_rate :=
    coalesce(v_commission_rate, 15);

  IF v_commission_rate < 0
     OR v_commission_rate > 100
     OR v_commission_rate::text = 'NaN'
  THEN
    RAISE EXCEPTION 'Invalid driver commission rate';
  END IF;

  v_platform_fee :=
    round(v_amount * v_commission_rate / 100, 2);

  v_driver_net :=
    v_amount - v_platform_fee;

  -- Create a paid bank-transfer payment record.
  INSERT INTO public.driver_hire_payments (
    driver_hire_request_id,
    driver_application_id,
    provider,
    provider_reference,
    gross_amount,
    platform_fee,
    driver_net,
    currency,
    status,
    paid_at,
    created_at,
    updated_at
  )
  VALUES (
    v_request.id,
    v_agreement.driver_application_id,
    'bank_transfer',
    v_reference,
    v_amount,
    v_platform_fee,
    v_driver_net,
    'NGN',
    'paid',
    v_now,
    v_now,
    v_now
  )
  RETURNING id INTO v_payment_id;

  -- Confirm booking and preserve an existing PIN.
  UPDATE public.driver_hire_requests
  SET
    status = 'confirmed',
    job_start_pin = coalesce(
      nullif(job_start_pin, ''),
      p_job_start_pin
    ),
    updated_at = v_now
  WHERE id = v_request.id;

  -- Record driver earnings exactly once.
  INSERT INTO public.driver_hire_earnings (
    driver_hire_request_id,
    driver_application_id,
    payment_id,
    gross_amount,
    commission_amount,
    net_amount,
    status
  )
  VALUES (
    v_request.id,
    v_agreement.driver_application_id,
    v_payment_id,
    v_amount,
    v_platform_fee,
    v_driver_net,
    'pending'
  );

  -- This update activates the shared bank-credit
  -- trigger and rejects duplicate bank references.
  UPDATE public.driver_hire_bank_transfer_reports
  SET
    status = 'verified',
    verified_amount = v_amount,
    bank_credit_reference = v_reference,
    verified_at = v_now,
    updated_at = v_now
  WHERE id = v_report.id;

  INSERT INTO public.driver_hire_events (
    driver_hire_request_id,
    event_type,
    actor_role,
    actor_id,
    metadata
  )
  VALUES (
    v_request.id,
    'payment_confirmed',
    'admin',
    NULL,
    pg_catalog.jsonb_build_object(
      'payment_method', 'bank_transfer',
      'payment_id', v_payment_id,
      'report_id', v_report.id,
      'bank_credit_reference', v_reference,
      'amount', v_amount,
      'commission_rate', v_commission_rate,
      'platform_fee', v_platform_fee,
      'driver_net', v_driver_net
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'alreadyVerified', false,
    'requestId', v_request.id,
    'paymentId', v_payment_id,
    'driverApplicationId',
      v_agreement.driver_application_id,
    'amount', v_amount,
    'commissionRate', v_commission_rate,
    'platformFee', v_platform_fee,
    'driverNet', v_driver_net
  );

END;
$function$;
CREATE OR REPLACE FUNCTION public.confirm_vehicle_hire_bank_transfer(p_report_id uuid, p_verified_amount numeric, p_bank_credit_reference text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_report public.vehicle_hire_bank_transfer_reports%ROWTYPE;
  v_booking public.vehicle_hire_requests%ROWTYPE;
  v_agreement public.vehicle_hire_agreements%ROWTYPE;

  v_amount NUMERIC;
  v_commission NUMERIC;
  v_owner_net NUMERIC;
  v_credit_reference TEXT;
  v_now TIMESTAMPTZ := now();
  v_pin TEXT;
BEGIN

  -- Never allow a customer to execute
  -- this financial approval function.

  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Authorised server access required.';
  END IF;

  -- Lock the report to prevent concurrent approvals.

  SELECT *
  INTO v_report
  FROM public.vehicle_hire_bank_transfer_reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bank transfer report not found.';
  END IF;

  -- Safe repeated request: do not create
  -- earnings or events a second time.

  IF v_report.status = 'verified' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'alreadyVerified', true,
      'bookingId', v_report.vehicle_hire_request_id
    );
  END IF;

  IF v_report.status <> 'reported' THEN
    RAISE EXCEPTION 'This report cannot be approved.';
  END IF;

  -- Verify the bank-statement identifier.

  v_credit_reference :=
    btrim(coalesce(p_bank_credit_reference, ''));

  IF length(v_credit_reference) < 6
     OR length(v_credit_reference) > 120
     OR v_credit_reference ~ '[[:cntrl:]]'
  THEN
    RAISE EXCEPTION
      'Enter a valid bank-statement transaction identifier.';
  END IF;

  -- Lock booking and verify payment eligibility.

  SELECT *
  INTO v_booking
  FROM public.vehicle_hire_requests
  WHERE id = v_report.vehicle_hire_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found.';
  END IF;

  IF v_booking.status <> 'awaiting_payment' THEN
    RAISE EXCEPTION 'Booking is not awaiting payment.';
  END IF;

  IF v_booking.selected_offer_id IS NULL THEN
    RAISE EXCEPTION 'No accepted quotation found.';
  END IF;

  -- Check the accepted agreement.

  SELECT *
  INTO STRICT v_agreement
  FROM public.vehicle_hire_agreements
  WHERE vehicle_hire_request_id = v_booking.id;

  IF v_agreement.accepted_offer_id
       IS DISTINCT FROM v_booking.selected_offer_id
     OR v_agreement.car_id
       IS DISTINCT FROM v_booking.car_id
     OR v_agreement.agreed_amount
       IS DISTINCT FROM v_booking.agreed_amount
  THEN
    RAISE EXCEPTION 'Booking agreement mismatch.';
  END IF;

  v_amount := v_agreement.agreed_amount;

  IF v_amount <= 0
     OR p_verified_amount IS NULL
     OR p_verified_amount <> v_amount
  THEN
    RAISE EXCEPTION
      'Verified bank credit does not match the agreed amount.';
  END IF;

  -- Never approve another payment where an
  -- existing online payment is paid or pending.
  -- A pending Paystack attempt must be reconciled first.

  IF EXISTS (
    SELECT 1
    FROM public.vehicle_hire_payments
    WHERE vehicle_hire_request_id = v_booking.id
      AND status IN ('paid', 'pending')
  ) THEN
    RAISE EXCEPTION
      'An online payment requires reconciliation before bank approval.';
  END IF;

  -- Do not create earnings twice.

  IF EXISTS (
    SELECT 1
    FROM public.vehicle_hire_earnings
    WHERE vehicle_hire_request_id = v_booking.id
  ) THEN
    RAISE EXCEPTION
      'Owner earnings already exist for this booking.';
  END IF;

  -- Calculate the standard 15% commission.

  v_commission := round(v_amount * 0.15, 2);
  v_owner_net := v_amount - v_commission;

  -- Prepare a booking start PIN if absent.
  -- Keep existing PINs unchanged.

  v_pin := coalesce(
    v_booking.hire_start_pin,
    (
      1000 + (
        ('x' || substr(
          md5(gen_random_uuid()::text), 1, 7
        ))::bit(28)::bigint % 9000
      )
    )::text
  );

  -- Confirm the booking.

  UPDATE public.vehicle_hire_requests
  SET
    status = 'confirmed',
    hire_start_pin = v_pin,
    updated_at = v_now
  WHERE id = v_booking.id;

  -- Record owner earnings, not an immediate payout.

  INSERT INTO public.vehicle_hire_earnings (
    vehicle_hire_request_id,
    car_id,
    gross_amount,
    commission_percent,
    commission_amount,
    owner_net_amount,
    status
  )
  VALUES (
    v_booking.id,
    v_agreement.car_id,
    v_amount,
    15,
    v_commission,
    v_owner_net,
    'pending'
  );

  -- Record the verified manual payment.

  UPDATE public.vehicle_hire_bank_transfer_reports
  SET
    status = 'verified',
    verified_amount = v_amount,
    bank_credit_reference = v_credit_reference,
    verified_at = v_now,
    updated_at = v_now
  WHERE id = v_report.id;

  -- Create an audit event.

  INSERT INTO public.vehicle_hire_events (
    vehicle_hire_request_id,
    event_type,
    actor_role,
    metadata
  )
  VALUES (
    v_booking.id,
    'payment_confirmed',
    'system',
    jsonb_build_object(
      'payment_method', 'manual_bank_transfer',
      'report_id', v_report.id,
      'bank_credit_reference', v_credit_reference,
      'verification_source', 'admin_bank_credit_check',
      'amount', v_amount,
      'commission_percent', 15,
      'commission_amount', v_commission,
      'owner_net_amount', v_owner_net
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'alreadyVerified', false,
    'bookingId', v_booking.id,
    'amount', v_amount,
    'commissionAmount', v_commission,
    'ownerNetAmount', v_owner_net
  );

END;
$function$;
COMMIT;
