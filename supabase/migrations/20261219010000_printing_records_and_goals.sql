-- Patrichia Store: printing records, business targets and personal goals.
CREATE TABLE IF NOT EXISTS public.printing_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_date date NOT NULL,
  activity_status text NOT NULL DEFAULT 'printed' CHECK (activity_status IN ('printed','no_print')),
  school_customer text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS printing_records_date_idx ON public.printing_records(record_date DESC);

CREATE TABLE IF NOT EXISTS public.printing_record_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES public.printing_records(id) ON DELETE CASCADE,
  garment_type text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS printing_record_items_record_idx ON public.printing_record_items(record_id);

CREATE TABLE IF NOT EXISTS public.printing_record_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES public.printing_records(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  paid_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS printing_record_payments_record_idx ON public.printing_record_payments(record_id, paid_at);

CREATE TABLE IF NOT EXISTS public.printing_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_type text NOT NULL CHECK (period_type IN ('annual','monthly','weekly')),
  metric text NOT NULL CHECK (metric IN ('garments','revenue')),
  target_value numeric(14,2) NOT NULL CHECK (target_value > 0),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS printing_targets_period_idx ON public.printing_targets(starts_on, ends_on);

CREATE TABLE IF NOT EXISTS public.personal_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  notes text,
  target_amount numeric(12,2),
  target_year integer NOT NULL DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::integer,
  target_month integer CHECK (target_month BETWEEN 1 AND 12),
  deadline date,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed')),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS personal_goals_year_idx ON public.personal_goals(target_year, status);

CREATE TABLE IF NOT EXISTS public.records_goals_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  reminder_email text,
  reminder_frequency text NOT NULL DEFAULT 'fortnightly' CHECK (reminder_frequency IN ('weekly','fortnightly','monthly')),
  reminders_enabled boolean NOT NULL DEFAULT false,
  available_for_goals numeric(12,2) NOT NULL DEFAULT 0 CHECK (available_for_goals >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.records_goals_settings(id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.records_goals_email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_email text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  period_start timestamptz,
  period_end timestamptz,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS records_goals_email_logs_sent_idx ON public.records_goals_email_logs(sent_at DESC);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'printing_records','printing_record_items','printing_record_payments',
    'printing_targets','personal_goals','records_goals_settings','records_goals_email_logs'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "Admins manage %s" ON public.%I', t, t);
    EXECUTE format(
      'CREATE POLICY "Admins manage %s" ON public.%I FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())',
      t, t
    );
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.printing_records, public.printing_record_items,
  public.printing_record_payments, public.printing_targets, public.personal_goals,
  public.records_goals_settings TO authenticated;
GRANT SELECT ON public.records_goals_email_logs TO authenticated;
GRANT ALL ON public.printing_records, public.printing_record_items, public.printing_record_payments,
  public.printing_targets, public.personal_goals, public.records_goals_settings,
  public.records_goals_email_logs TO service_role;
