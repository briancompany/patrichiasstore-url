DROP POLICY IF EXISTS "public_insert_orders" ON public.orders;
DROP POLICY IF EXISTS "public_insert_order_items" ON public.order_items;
REVOKE INSERT ON TABLE public.orders, public.order_items FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_public_order_with_items(_order jsonb, _items jsonb, _email text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_id uuid := gen_random_uuid();
  v_code text := 'PS-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  v_total integer := COALESCE((_order->>'total_amount')::integer, 0);
  v_name text := btrim(COALESCE(_order->>'customer_name', ''));
  v_phone text := btrim(COALESCE(_order->>'customer_phone', ''));
  v_delivery_type public.delivery_type;
  v_payment_method text := COALESCE(NULLIF(btrim(_order->>'payment_method'), ''), 'pesapal');
  v_is_new_school boolean := COALESCE((_order->>'is_new_school')::boolean, false);
  v_status public.order_status;
  v_linked_school_id uuid;
  e jsonb;
  v_qty integer;
  v_price integer;
  v_shortfall integer;
  v_product_id uuid;
BEGIN
  IF jsonb_typeof(_order) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid order details';
  END IF;
  IF v_name = '' OR length(v_name) > 120 THEN
    RAISE EXCEPTION 'Please enter your name';
  END IF;
  IF length(v_phone) > 40 OR length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 9 THEN
    RAISE EXCEPTION 'Please enter a valid phone number';
  END IF;
  IF v_total <= 0 OR v_total > 1000000 THEN
    RAISE EXCEPTION 'Invalid order total';
  END IF;
  IF COALESCE(_order->>'delivery_type', 'pickup') NOT IN ('pickup', 'delivery') THEN
    RAISE EXCEPTION 'Choose a valid delivery method';
  END IF;
  v_delivery_type := COALESCE((_order->>'delivery_type')::public.delivery_type, 'pickup'::public.delivery_type);
  IF v_delivery_type = 'delivery' AND NULLIF(btrim(_order->>'delivery_location'), '') IS NULL THEN
    RAISE EXCEPTION 'Please enter a delivery location';
  END IF;
  IF v_payment_method NOT IN ('pesapal', 'mpesa', 'cash') THEN
    RAISE EXCEPTION 'Choose a valid payment method';
  END IF;
  IF _items IS NULL OR jsonb_typeof(_items) IS DISTINCT FROM 'array'
     OR jsonb_array_length(_items) < 1 OR jsonb_array_length(_items) > 50 THEN
    RAISE EXCEPTION 'Your order has no items';
  END IF;

  v_status := CASE WHEN v_is_new_school
    THEN 'new_school_setup'::public.order_status
    ELSE 'pending'::public.order_status
  END;

  IF COALESCE(_order->>'linked_school_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    SELECT s.id INTO v_linked_school_id
    FROM public.schools s
    WHERE s.id = (_order->>'linked_school_id')::uuid;
  END IF;

  INSERT INTO public.orders (
    id, customer_name, customer_phone, customer_school, delivery_type, delivery_location,
    notes, total_amount, status, is_new_school, linked_school_id, is_special_order,
    special_order_note, payment_method, payment_status
  ) VALUES (
    v_id, v_name, v_phone, left(NULLIF(btrim(_order->>'customer_school'), ''), 120),
    v_delivery_type, left(NULLIF(btrim(_order->>'delivery_location'), ''), 300),
    left(NULLIF(btrim(_order->>'notes'), ''), 1000), v_total, v_status, v_is_new_school,
    v_linked_school_id, COALESCE((_order->>'is_special_order')::boolean, false),
    left(NULLIF(btrim(_order->>'special_order_note'), ''), 2000), v_payment_method, 'pending'
  );

  FOR e IN SELECT value FROM jsonb_array_elements(_items)
  LOOP
    IF jsonb_typeof(e) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Invalid order item';
    END IF;
    v_qty := COALESCE((e->>'quantity')::integer, 0);
    v_price := COALESCE((e->>'price_at_purchase')::integer, -1);
    IF v_qty < 1 OR v_qty > 200 THEN
      RAISE EXCEPTION 'Invalid quantity';
    END IF;
    IF v_price < 0 OR v_price > 1000000 THEN
      RAISE EXCEPTION 'Invalid price';
    END IF;
    v_shortfall := LEAST(v_qty, GREATEST(0, COALESCE((e->>'shortfall_quantity')::integer, 0)));

    v_product_id := NULL;
    IF COALESCE(e->>'product_id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      SELECT p.id INTO v_product_id
      FROM public.products p
      WHERE p.id = (e->>'product_id')::uuid;
    END IF;

    INSERT INTO public.order_items (
      order_id, product_id, product_name, school_name, size, quantity, price_at_purchase,
      printing_required, logo_url, color, sample_image_url, shortfall_quantity
    ) VALUES (
      v_id, v_product_id, left(COALESCE(NULLIF(btrim(e->>'product_name'), ''), 'Item'), 200),
      left(NULLIF(btrim(e->>'school_name'), ''), 120), left(COALESCE(NULLIF(btrim(e->>'size'), ''), '-'), 40),
      v_qty, v_price, COALESCE((e->>'printing_required')::boolean, false),
      left(NULLIF(btrim(e->>'logo_url'), ''), 2048), left(NULLIF(btrim(e->>'color'), ''), 100),
      left(NULLIF(btrim(e->>'sample_image_url'), ''), 2048), v_shortfall
    );
  END LOOP;

  PERFORM public.upsert_order_contact_email(v_id, _email, v_name, v_phone);
  INSERT INTO public.order_tracking (order_id, tracking_code) VALUES (v_id, v_code);

  RETURN jsonb_build_object('order_id', v_id, 'tracking_code', v_code, 'status', v_status);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_public_order_with_items(jsonb, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_public_order_with_items(jsonb, jsonb, text) TO anon, authenticated, service_role;

ALTER POLICY "Staff can upload quotation pdfs" ON storage.objects
TO authenticated
WITH CHECK (
  bucket_id = 'quotations'
  AND owner_id = (select auth.uid())::text
  AND (
    (select public.has_staff_role((select auth.uid()), 'admin'))
    OR (select public.has_staff_role((select auth.uid()), 'quotation_staff'))
  )
);

ALTER POLICY "Staff can read quotation pdfs" ON storage.objects
TO authenticated
USING (
  bucket_id = 'quotations'
  AND (
    (select public.has_staff_role((select auth.uid()), 'admin'))
    OR (select public.has_staff_role((select auth.uid()), 'quotation_staff'))
  )
);

ALTER POLICY "Staff can update quotation pdfs" ON storage.objects
TO authenticated
USING (
  bucket_id = 'quotations'
  AND (
    (owner_id = (select auth.uid())::text
      AND (select public.has_staff_role((select auth.uid()), 'quotation_staff')))
    OR (select public.has_staff_role((select auth.uid()), 'admin'))
  )
)
WITH CHECK (
  bucket_id = 'quotations'
  AND (
    (owner_id = (select auth.uid())::text
      AND (select public.has_staff_role((select auth.uid()), 'quotation_staff')))
    OR (select public.has_staff_role((select auth.uid()), 'admin'))
  )
);

ALTER POLICY "Staff can delete quotation pdfs" ON storage.objects
TO authenticated
USING (
  bucket_id = 'quotations'
  AND (
    (owner_id = (select auth.uid())::text
      AND (select public.has_staff_role((select auth.uid()), 'quotation_staff')))
    OR (select public.has_staff_role((select auth.uid()), 'admin'))
  )
);