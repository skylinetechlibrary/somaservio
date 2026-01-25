-- Fix the UPDATE policy to use public role like the other policies
DROP POLICY IF EXISTS "Teachers can update their own live sessions" ON public.live_sessions;

CREATE POLICY "Teachers can update their own live sessions"
ON public.live_sessions
FOR UPDATE
TO public
USING (auth.uid() = teacher_id)
WITH CHECK (auth.uid() = teacher_id);