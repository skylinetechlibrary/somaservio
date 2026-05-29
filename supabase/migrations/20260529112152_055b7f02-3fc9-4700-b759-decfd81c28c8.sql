GRANT SELECT ON public.resources TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resources TO authenticated;
GRANT ALL ON public.resources TO service_role;

GRANT SELECT ON public.syllabus_subjects TO anon;
GRANT SELECT ON public.syllabus_subjects TO authenticated;
GRANT ALL ON public.syllabus_subjects TO service_role;

GRANT SELECT, INSERT ON public.downloads TO authenticated;
GRANT ALL ON public.downloads TO service_role;

GRANT SELECT ON public.resource_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.resource_likes TO authenticated;
GRANT ALL ON public.resource_likes TO service_role;

GRANT SELECT ON public.resource_documents TO anon;
GRANT SELECT ON public.resource_documents TO authenticated;
GRANT ALL ON public.resource_documents TO service_role;

GRANT SELECT ON public.resource_document_chunks TO anon;
GRANT SELECT ON public.resource_document_chunks TO authenticated;
GRANT ALL ON public.resource_document_chunks TO service_role;

GRANT SELECT ON public.saved_resources TO authenticated;
GRANT ALL ON public.saved_resources TO service_role;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_user_level() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.increment_preview_count(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_download_resource(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_access_resource_index(uuid) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Resource owners can update their uploads" ON public.resources;
CREATE POLICY "Resource owners can update their uploads"
ON public.resources
FOR UPDATE
TO authenticated
USING (
  auth.uid() = uploader_id
  OR auth.uid() = uploaded_by_user_id
)
WITH CHECK (
  auth.uid() = uploader_id
  OR auth.uid() = uploaded_by_user_id
);

DROP POLICY IF EXISTS "Resource owners can delete their uploads" ON public.resources;
CREATE POLICY "Resource owners can delete their uploads"
ON public.resources
FOR DELETE
TO authenticated
USING (
  auth.uid() = uploader_id
  OR auth.uid() = uploaded_by_user_id
);

DROP POLICY IF EXISTS "Users can delete their own thumbnails" ON storage.objects;
CREATE POLICY "Users can delete their own thumbnails"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'thumbnails'
  AND (
    owner = auth.uid()
    OR (auth.uid())::text = (storage.foldername(name))[1]
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  )
);