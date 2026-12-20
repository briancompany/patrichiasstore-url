CREATE OR REPLACE FUNCTION public.sync_goals_reminder_vault(
  p_goals_cron_secret text,
  p_project_url text,
  p_anon_key text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret_id uuid;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;
  IF COALESCE(length(p_goals_cron_secret), 0) < 32 THEN
    RAISE EXCEPTION 'Invalid goals scheduler secret';
  END IF;
  IF COALESCE(p_project_url, '') !~ '^https://[a-z0-9-]+\\.supabase\\.co$' THEN
    RAISE EXCEPTION 'Invalid project URL';
  END IF;
  IF COALESCE(length(p_anon_key), 0) < 20 THEN
    RAISE EXCEPTION 'Invalid public key';
  END IF;

  SELECT id INTO v_secret_id FROM vault.secrets WHERE name = 'project_url';
  IF v_secret_id IS NULL THEN
    PERFORM vault.create_secret(p_project_url, 'project_url', 'Project endpoint for the goals reminder schedule');
  ELSE
    PERFORM vault.update_secret(v_secret_id, p_project_url, NULL, NULL, NULL);
  END IF;

  SELECT id INTO v_secret_id FROM vault.secrets WHERE name = 'anon_key';
  IF v_secret_id IS NULL THEN
    PERFORM vault.create_secret(p_anon_key, 'anon_key', 'Public app key for the goals reminder schedule');
  ELSE
    PERFORM vault.update_secret(v_secret_id, p_anon_key, NULL, NULL, NULL);
  END IF;

  SELECT id INTO v_secret_id FROM vault.secrets WHERE name = 'goals_cron_secret';
  IF v_secret_id IS NULL THEN
    PERFORM vault.create_secret(p_goals_cron_secret, 'goals_cron_secret', 'Shared authentication for the goals reminder schedule');
  ELSE
    PERFORM vault.update_secret(v_secret_id, p_goals_cron_secret, NULL, NULL, NULL);
  END IF;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_goals_reminder_vault(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_goals_reminder_vault(text, text, text) TO service_role;