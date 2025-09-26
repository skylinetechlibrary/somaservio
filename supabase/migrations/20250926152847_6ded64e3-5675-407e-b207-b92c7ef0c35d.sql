-- Create storage policies for library-resources bucket
-- Note: These policies apply to the storage.objects table

-- Policy to allow anyone to upload files to library-resources bucket
CREATE POLICY "Allow public uploads to library-resources"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'library-resources');

-- Policy to allow anyone to view files in library-resources bucket  
CREATE POLICY "Allow public access to library-resources"
ON storage.objects
FOR SELECT
USING (bucket_id = 'library-resources');

-- Policy to allow anyone to update files in library-resources bucket
CREATE POLICY "Allow public updates to library-resources"
ON storage.objects
FOR UPDATE
USING (bucket_id = 'library-resources');

-- Policy to allow anyone to delete files from library-resources bucket
CREATE POLICY "Allow public deletes from library-resources"
ON storage.objects
FOR DELETE
USING (bucket_id = 'library-resources');