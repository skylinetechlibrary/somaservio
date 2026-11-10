CREATE OR REPLACE FUNCTION public.can_message_user(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND target_user_id IS NOT NULL
    AND target_user_id <> auth.uid()
    -- Blocking always wins, in either direction.
    AND NOT EXISTS (
      SELECT 1 FROM public.blocked_users b
      WHERE (b.blocker_id = auth.uid() AND b.blocked_id = target_user_id)
         OR (b.blocker_id = target_user_id AND b.blocked_id = auth.uid())
    )
    AND (
      -- 1. Either person follows the other.
      EXISTS (
        SELECT 1 FROM public.followers f
        WHERE (f.follower_id = auth.uid() AND f.following_id = target_user_id)
           OR (f.follower_id = target_user_id AND f.following_id = auth.uid())
      )
      -- 2. They already share a private one-to-one chat.
      OR EXISTS (
        SELECT 1
        FROM public.conversations c
        JOIN public.conversation_participants me ON me.conversation_id = c.id AND me.user_id = auth.uid()
        JOIN public.conversation_participants them ON them.conversation_id = c.id AND them.user_id = target_user_id
        WHERE c.is_group IS NOT TRUE
      )
      -- 3. Job application between applicant and the job's poster (either way).
      OR EXISTS (
        SELECT 1 FROM public.job_applications a
        JOIN public.jobs j ON j.id = a.job_id
        WHERE (a.user_id = auth.uid() AND j.user_id = target_user_id)
           OR (a.user_id = target_user_id AND j.user_id = auth.uid())
      )
      -- 4. Contacting someone who has posted a job.
      OR EXISTS (SELECT 1 FROM public.jobs j WHERE j.user_id = target_user_id)
      -- 5. Contacting a job seeker whose profile is visible to employers.
      OR EXISTS (
        SELECT 1 FROM public.job_seeker_profiles s
        WHERE s.user_id = target_user_id AND s.is_visible IS TRUE
      )
      -- 6. Contacting an approved, active service provider.
      OR EXISTS (
        SELECT 1 FROM public.service_providers p
        WHERE p.user_id = target_user_id AND p.is_active IS TRUE AND p.status = 'approved'
      )
      -- 7. A provider replying to someone who requested a quote from them.
      OR EXISTS (
        SELECT 1 FROM public.provider_quote_requests q
        JOIN public.service_providers p ON p.id = q.provider_id
        WHERE (q.user_id = target_user_id AND p.user_id = auth.uid())
           OR (q.user_id = auth.uid() AND p.user_id = target_user_id)
      )
    )
$$;
REVOKE ALL ON FUNCTION public.can_message_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_message_user(uuid) TO authenticated, service_role;
COMMENT ON FUNCTION public.can_message_user(uuid) IS 'Chat permission: never when blocked; otherwise allowed for follows, existing private chats, job poster/applicant, visible job seekers, approved service providers and quote requests. Read-only, fixed search_path.';