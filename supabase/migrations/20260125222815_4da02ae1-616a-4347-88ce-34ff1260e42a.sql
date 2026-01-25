-- Drop and recreate the UPDATE policy with proper WITH CHECK clause
DROP POLICY IF EXISTS "Teachers can update their own live sessions" ON public.live_sessions;

CREATE POLICY "Teachers can update their own live sessions"
ON public.live_sessions
FOR UPDATE
TO authenticated
USING (auth.uid() = teacher_id)
WITH CHECK (auth.uid() = teacher_id);