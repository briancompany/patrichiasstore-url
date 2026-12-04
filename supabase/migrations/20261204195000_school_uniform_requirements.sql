-- School-specific uniform requirements are reference data only.
-- They never create products or assign products to schools.
CREATE TABLE IF NOT EXISTS public.school_uniform_requirements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  uniform_type TEXT NOT NULL,
  colour TEXT NOT NULL,
  specification TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT school_uniform_requirements_unique UNIQUE (school_id, uniform_type, colour)
);

CREATE INDEX IF NOT EXISTS idx_school_uniform_requirements_school
  ON public.school_uniform_requirements(school_id);

ALTER TABLE public.school_uniform_requirements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view school uniform requirements" ON public.school_uniform_requirements;
CREATE POLICY "Public can view school uniform requirements"
  ON public.school_uniform_requirements FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage school uniform requirements" ON public.school_uniform_requirements;
CREATE POLICY "Admins can manage school uniform requirements"
  ON public.school_uniform_requirements FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT ON public.school_uniform_requirements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.school_uniform_requirements TO authenticated;
