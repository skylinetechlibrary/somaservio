
DROP POLICY IF EXISTS "Insert watch session" ON public.video_watch_sessions;
DROP POLICY IF EXISTS "Update own watch session by session_id" ON public.video_watch_sessions;

CREATE POLICY "Insert watch session"
ON public.video_watch_sessions
FOR INSERT
TO anon, authenticated
WITH CHECK (
  (auth.uid() IS NULL AND user_id IS NULL)
  OR (auth.uid() IS NOT NULL AND user_id = auth.uid())
);

CREATE POLICY "Update own watch session"
ON public.video_watch_sessions
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());
