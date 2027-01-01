-- Track active anonymous storefront sessions independently from interaction events.
CREATE TABLE public.visitor_presence (
  session_id text PRIMARY KEY CHECK (session_id ~ '^[a-f0-9]{32}$'),
  visitor_id text NOT NULL CHECK (visitor_id ~ '^[a-f0-9]{32}$'),
  page text NOT NULL CHECK (char_length(page) <= 200),
  device_type text NOT NULL CHECK (device_type IN ('mobile','desktop','tablet')),
  last_seen timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX visitor_presence_last_seen_idx ON public.visitor_presence (last_seen DESC);
ALTER TABLE public.visitor_presence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view active visitor presence" ON public.visitor_presence
  FOR SELECT TO authenticated USING (public.is_admin());
REVOKE ALL ON public.visitor_presence FROM anon, authenticated;
GRANT SELECT ON public.visitor_presence TO authenticated;

CREATE OR REPLACE FUNCTION public.record_visitor_presence(
  _visitor_id text, _session_id text, _page text, _device_type text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
BEGIN
  IF _visitor_id !~ '^[a-f0-9]{32}$' OR _session_id !~ '^[a-f0-9]{32}$'
     OR _page IS NULL OR char_length(_page) > 200
     OR _device_type NOT IN ('mobile','desktop','tablet') THEN
    RETURN false;
  END IF;
  INSERT INTO public.visitor_presence (session_id, visitor_id, page, device_type, last_seen)
  VALUES (_session_id, _visitor_id, _page, _device_type, now())
  ON CONFLICT (session_id) DO UPDATE SET
    visitor_id = EXCLUDED.visitor_id, page = EXCLUDED.page,
    device_type = EXCLUDED.device_type, last_seen = now();
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.record_visitor_presence(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_visitor_presence(text,text,text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.visitor_live_presence()
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  WITH active AS (
    SELECT visitor_id, session_id, page, device_type
    FROM public.visitor_presence
    WHERE last_seen >= now() - interval '2 minutes'
  )
  SELECT CASE WHEN public.is_admin() THEN jsonb_build_object(
    'live_now', (SELECT count(DISTINCT visitor_id) FROM active),
    'active_sessions', (SELECT count(*) FROM active),
    'unique_visitors', (SELECT count(DISTINCT visitor_id) FROM active),
    'product_viewers', (SELECT count(DISTINCT visitor_id) FROM active WHERE page ILIKE '/shop/product/%' OR page ILIKE '/product/%' OR page ILIKE '/products/%'),
    'school_browsers', (SELECT count(DISTINCT visitor_id) FROM active WHERE page ILIKE '/school/%' OR page ILIKE '/schools/%' OR page ILIKE '/uniform-shop/%'),
    'cart_activity', (SELECT count(DISTINCT visitor_id) FROM active WHERE page ILIKE '%/cart%' OR page ILIKE '%/checkout%'),
    'other_browsers', (SELECT count(DISTINCT visitor_id) FROM active WHERE NOT (
      page ILIKE '/shop/product/%' OR page ILIKE '/product/%' OR page ILIKE '/products/%' OR page ILIKE '/school/%'
      OR page ILIKE '/schools/%' OR page ILIKE '/uniform-shop/%'
      OR page ILIKE '%/cart%' OR page ILIKE '%/checkout%')),
    'updated_at', now()
  ) ELSE NULL END;
$$;
REVOKE ALL ON FUNCTION public.visitor_live_presence() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visitor_live_presence() TO authenticated;
