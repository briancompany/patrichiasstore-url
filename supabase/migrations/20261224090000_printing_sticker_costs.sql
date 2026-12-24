-- Add per-clothing sticker production tracking to existing printing records.
-- Existing records remain intact; legacy items default to no sticker production.
ALTER TABLE public.printing_record_items
  ADD COLUMN IF NOT EXISTS sticker_printing boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS sticker_quantity integer NOT NULL DEFAULT 0 CHECK (sticker_quantity >= 0),
  ADD COLUMN IF NOT EXISTS sticker_unit_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (sticker_unit_cost >= 0),
  ADD COLUMN IF NOT EXISTS metres_used numeric(10,3) NOT NULL DEFAULT 0 CHECK (metres_used >= 0);

COMMENT ON COLUMN public.printing_record_items.sticker_printing IS 'Whether sticker production was included for this clothing type.';
COMMENT ON COLUMN public.printing_record_items.sticker_quantity IS 'Number of stickers produced for this clothing type.';
COMMENT ON COLUMN public.printing_record_items.sticker_unit_cost IS 'Manually entered cost per sticker in KSh.';
COMMENT ON COLUMN public.printing_record_items.metres_used IS 'Material metres used, tracked separately from sticker cost.';
