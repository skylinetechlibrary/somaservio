-- Add thumbnail_url column to videos table
ALTER TABLE public.videos ADD COLUMN thumbnail_url TEXT;

-- Create storage bucket for video thumbnails
INSERT INTO storage.buckets (id, name, public)
VALUES ('video-thumbnails', 'video-thumbnails', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for video thumbnails
CREATE POLICY "Video thumbnails are publicly accessible"
ON storage.objects
FOR SELECT
USING (bucket_id = 'video-thumbnails');

CREATE POLICY "Authenticated users can upload video thumbnails"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'video-thumbnails' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Users can update their own video thumbnails"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'video-thumbnails' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Users can delete their own video thumbnails"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'video-thumbnails' AND
  auth.role() = 'authenticated'
);