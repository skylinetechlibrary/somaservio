-- Add cover letter URL column for uploaded cover letters
ALTER TABLE public.job_applications 
ADD COLUMN IF NOT EXISTS cover_letter_url text;

-- Create storage bucket for cover letters
INSERT INTO storage.buckets (id, name, public)
VALUES ('applications-cover-letters', 'applications-cover-letters', false)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for cover letters bucket
CREATE POLICY "Applicants can upload their own cover letters"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'applications-cover-letters' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Applicants can view their own cover letters"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'applications-cover-letters' 
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Employers can view cover letters for their job applications"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'applications-cover-letters' 
  AND EXISTS (
    SELECT 1 FROM job_applications ja
    JOIN jobs j ON ja.job_id = j.id
    WHERE ja.cover_letter_url = name
    AND j.user_id = auth.uid()
  )
);