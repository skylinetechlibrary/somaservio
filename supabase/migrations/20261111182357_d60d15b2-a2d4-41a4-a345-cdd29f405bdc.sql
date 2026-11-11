-- Replace broad "anyone can read" SELECT policies on public buckets.
-- Public buckets still serve files via public URLs (no RLS involved);
-- these policies only control API listing/signing/management of objects.

DROP POLICY IF EXISTS "Public can view avatars" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view group avatars" ON storage.objects;
DROP POLICY IF EXISTS "Video thumbnails are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view provider logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view exam board logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view exam thumbnails" ON storage.objects;
DROP POLICY IF EXISTS "Allow public access to library-resources" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view library files" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view thumbnails" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view school media" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view school covers" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view school logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view admin photos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view provider gallery" ON storage.objects;
DROP POLICY IF EXISTS "Public read anthem audio" ON storage.objects;
DROP POLICY IF EXISTS "Public read anthem covers" ON storage.objects;
DROP POLICY IF EXISTS "Public read public school resources" ON storage.objects;

-- Personal-folder buckets: uploader only
CREATE POLICY "Owners can view their personal public assets"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = ANY (ARRAY['avatars','group-avatars','video-thumbnails','provider-logos','exam-board-logos'])
  AND (
    owner_id = (select auth.uid()::text)
    OR (storage.foldername(name))[1] = (select auth.uid()::text)
  )
);

-- Library, thumbnails, exam thumbnails: uploader or admin
CREATE POLICY "Owners or admins can view content assets"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = ANY (ARRAY['library-resources','thumbnails','exam-thumbnails'])
  AND (
    owner_id = (select auth.uid()::text)
    OR (storage.foldername(name))[1] = (select auth.uid()::text)
    OR public.has_role((select auth.uid()), 'admin'::public.app_role)
  )
);

-- School assets: uploader or staff who can publish for that school
CREATE POLICY "Owners or school staff can view school assets"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = ANY (ARRAY['school-logos','school-covers','school-media','school-admin-photos'])
  AND (
    owner_id = (select auth.uid()::text)
    OR CASE
         WHEN (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         THEN public.can_publish_for_school(((storage.foldername(name))[1])::uuid)
         ELSE false
       END
  )
);

-- Provider gallery: uploader or the provider's owner
CREATE POLICY "Owners or provider owners can view provider gallery"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'provider-gallery'
  AND (
    owner_id = (select auth.uid()::text)
    OR EXISTS (
      SELECT 1 FROM public.service_providers sp
      WHERE (sp.id)::text = (storage.foldername(objects.name))[1]
        AND sp.user_id = (select auth.uid())
    )
  )
);

-- Anthems: uploader or admin
CREATE POLICY "Owners or admins can view anthem files"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = ANY (ARRAY['anthem-audio','anthem-covers'])
  AND (
    owner_id = (select auth.uid()::text)
    OR public.has_role((select auth.uid()), 'admin'::public.app_role)
  )
);