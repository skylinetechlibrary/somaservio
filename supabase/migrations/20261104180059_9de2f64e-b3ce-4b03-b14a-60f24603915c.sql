REVOKE ALL ON FUNCTION public.job_viewer_display_name(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_job_application_update() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_job_application_viewed(uuid) FROM PUBLIC, anon;