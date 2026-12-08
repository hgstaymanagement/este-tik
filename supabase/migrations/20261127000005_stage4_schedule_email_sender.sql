-- Runs the send-reminders Edge Function every 15 minutes, only when something is queued.
-- Replace <PROJECT_REF> and <ANON_KEY> (Project Settings > API; the anon key is public by design).
-- The function itself needs the secrets RESEND_API_KEY (and optionally REMINDER_FROM, SITE_URL).
select cron.schedule(
  'estate-tik-send-email', '*/15 * * * *',
  $cron$
  select net.http_post(
    url := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer <ANON_KEY>'),
    body := '{}'::jsonb)
  where exists (select 1 from public.notifications
                where channel = 'email' and (status = 'pending' or (status = 'failed' and attempts < 3)))
  $cron$);
