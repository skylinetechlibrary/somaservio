
-- Restrict library-resources bucket uploads to the user's own folder
DROP POLICY IF EXISTS "Authenticated users can upload library files" ON storage.objects;
CREATE POLICY "Authenticated users can upload library files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'library-resources'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

-- Restrict thumbnails bucket uploads to the user's own folder
DROP POLICY IF EXISTS "Authenticated users can upload thumbnails" ON storage.objects;
CREATE POLICY "Authenticated users can upload thumbnails"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'thumbnails'
  AND auth.uid() IS NOT NULL
  AND (auth.uid())::text = (storage.foldername(name))[1]
);

-- Tighten content_events INSERT policy so callers cannot spoof another user's id
DROP POLICY IF EXISTS "Anyone can insert events" ON public.content_events;
CREATE POLICY "Anyone can insert events"
ON public.content_events
FOR INSERT
TO anon, authenticated
WITH CHECK (
  user_id IS NULL OR user_id = auth.uid()
);
