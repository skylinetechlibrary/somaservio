
DROP POLICY IF EXISTS "System can insert activity logs" ON public.school_activity_logs;
CREATE POLICY "Authenticated users can insert activity logs"
  ON public.school_activity_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);
