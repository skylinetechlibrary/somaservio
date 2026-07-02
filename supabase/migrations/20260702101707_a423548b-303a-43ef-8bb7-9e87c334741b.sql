
-- Enable pg_cron for scheduled auto-publish
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- Function that flips due scheduled videos to published
CREATE OR REPLACE FUNCTION public.auto_publish_scheduled_videos()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.videos
     SET status = 'published',
         published_at = COALESCE(published_at, scheduled_at, now()),
         visibility = COALESCE(NULLIF(visibility,'private'), 'public')
   WHERE status = 'scheduled'
     AND scheduled_at IS NOT NULL
     AND scheduled_at <= now();
$$;

-- Unschedule any previous instance, then schedule every minute
DO $$
BEGIN
  PERFORM cron.unschedule('auto_publish_scheduled_videos');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'auto_publish_scheduled_videos',
  '* * * * *',
  $$SELECT public.auto_publish_scheduled_videos();$$
);
