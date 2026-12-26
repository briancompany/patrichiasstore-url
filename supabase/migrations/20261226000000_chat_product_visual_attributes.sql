-- Persistent, private cache for chatbot product-image attribute recognition.
-- Only the ai-chat Edge Function (service role) should read or write this table.
CREATE TABLE IF NOT EXISTS public.chat_product_visual_attributes (
  product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  colors text[] NOT NULL DEFAULT '{}'::text[],
  patterns text[] NOT NULL DEFAULT '{}'::text[],
  analyzed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.chat_product_visual_attributes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.chat_product_visual_attributes FROM anon, authenticated;
GRANT ALL ON TABLE public.chat_product_visual_attributes TO service_role;

CREATE INDEX IF NOT EXISTS idx_chat_product_visual_attributes_analyzed_at
  ON public.chat_product_visual_attributes (analyzed_at);
