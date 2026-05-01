-- 1. PROFILES: Restrict SELECT to authenticated users only (remove anon access)
DROP POLICY IF EXISTS "Public profile fields are viewable" ON public.profiles;

CREATE POLICY "Authenticated users can view profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- 2. EXAM-FILES STORAGE: Require completed purchase to download
DROP POLICY IF EXISTS "Authenticated users can view exam files" ON storage.objects;

CREATE POLICY "Exam file owners and purchasers can view"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'exam-files'
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR (auth.uid())::text = (storage.foldername(name))[1]
    OR EXISTS (
      SELECT 1
      FROM public.exam_orders eo
      JOIN public.exams e ON e.id = eo.exam_id
      WHERE eo.user_id = auth.uid()
        AND eo.status = 'completed'::order_status
        AND e.file_path = storage.objects.name
    )
    OR EXISTS (
      SELECT 1
      FROM public.exam_orders eo
      JOIN public.exam_order_items eoi ON eoi.order_id = eo.id
      JOIN public.exams e ON e.id = eoi.exam_id
      WHERE eo.user_id = auth.uid()
        AND eo.status = 'completed'::order_status
        AND e.file_path = storage.objects.name
    )
  )
);

-- 3. REALTIME RLS
ALTER TABLE IF EXISTS realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users scoped realtime access" ON realtime.messages;

CREATE POLICY "Authenticated users scoped realtime access"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  CASE
    WHEN realtime.topic() LIKE 'conversation:%' THEN
      EXISTS (
        SELECT 1 FROM public.conversation_participants cp
        WHERE cp.user_id = auth.uid()
          AND cp.conversation_id::text = split_part(realtime.topic(), ':', 2)
      )
    WHEN realtime.topic() LIKE 'private:%' THEN
      split_part(realtime.topic(), ':', 2) = auth.uid()::text
    ELSE true
  END
);

-- 4. Revoke EXECUTE from anon on sensitive SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.can_message_user(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.can_message_user(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_or_create_conversation(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.get_or_create_conversation(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.can_download_resource(uuid, uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.can_download_resource(uuid, uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.can_access_resource_index(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.can_access_resource_index(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.match_resource_document_chunks(uuid, double precision[], integer, double precision) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.match_resource_document_chunks(uuid, double precision[], integer, double precision) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.is_user_blocked_in_session(uuid, uuid, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_user_blocked_in_session(uuid, uuid, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.user_is_in_conversation(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.user_is_in_conversation(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.refresh_dm_pair_key(uuid) FROM anon, public;

REVOKE EXECUTE ON FUNCTION public.generate_secret_code() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.generate_learner_uid(text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.generate_teacher_uid(text) FROM anon, public;

REVOKE EXECUTE ON FUNCTION public.increment_preview_count(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.increment_preview_count(uuid) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.increment_viewer_count(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.increment_viewer_count(uuid) TO authenticated;
