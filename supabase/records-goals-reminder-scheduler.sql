-- Run this once in the Supabase SQL Editor AFTER setting the three Vault secrets below.
-- In Supabase Dashboard > Project Settings > Edge Functions > Secrets, add:
--   GOALS_CRON_SECRET = a long random value (same value stored in Vault below)
-- Then add these Vault secrets (replace the values before running):
--   project_url       = https://jkdxlbkckpwzmhdaoaoo.supabase.co
--   anon_key          = your project's anon/publishable key
--   goals_cron_secret = the exact same random value as GOALS_CRON_SECRET
--
-- Example Vault setup (replace both placeholders; run once):
-- SELECT vault.create_secret('https://jkdxlbkckpwzmhdaoaoo.supabase.co', 'project_url');
-- SELECT vault.create_secret('PASTE_YOUR_SUPABASE_ANON_KEY', 'anon_key');
-- SELECT vault.create_secret('PASTE_THE_SAME_GOALS_CRON_SECRET', 'goals_cron_secret');
-- Then uncomment and run those three statements.
-- Do not put the service-role key in Vault for this job. The function uses its
-- own service-role environment variable internally and the custom header protects the scheduler.

-- Remove an earlier copy if this setup is run again.
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'records-goals-email-reminders';

SELECT cron.schedule(
  'records-goals-email-reminders',
  '0 5 * * *',
  $$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'project_url')
           || '/functions/v1/send-goals-reminder',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'anon_key'),
      'x-goals-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'goals_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
-- Runs daily at 08:00 Nairobi time. The function sends only when the selected
-- weekly / fortnightly / monthly interval is due.
