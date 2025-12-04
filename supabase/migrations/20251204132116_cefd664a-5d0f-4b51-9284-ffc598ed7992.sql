-- Fix the notify_on_job_application function to handle null values
CREATE OR REPLACE FUNCTION public.notify_on_job_application()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  employer_id UUID;
  applicant_name TEXT;
  job_title_text TEXT;
BEGIN
  -- Get employer user_id and job title
  SELECT user_id, job_title INTO employer_id, job_title_text
  FROM jobs
  WHERE id = NEW.job_id;

  -- Get applicant name
  SELECT COALESCE(first_name || ' ' || last_name, email, 'Someone') INTO applicant_name
  FROM profiles
  WHERE id = NEW.user_id;

  -- Ensure we have valid values before inserting notifications
  job_title_text := COALESCE(job_title_text, 'a job');
  applicant_name := COALESCE(applicant_name, 'Someone');

  -- Notify employer
  INSERT INTO notifications (user_id, type, related_id, related_type, message)
  VALUES (
    employer_id,
    'job_application',
    NEW.id,
    'job_application',
    applicant_name || ' applied for ' || job_title_text
  );

  -- Notify applicant
  INSERT INTO notifications (user_id, type, related_id, related_type, message)
  VALUES (
    NEW.user_id,
    'application_submitted',
    NEW.id,
    'job_application',
    'Your application for ' || job_title_text || ' has been submitted'
  );

  RETURN NEW;
END;
$function$;

-- Add new columns to job_applications for comprehensive application data
ALTER TABLE public.job_applications 
ADD COLUMN IF NOT EXISTS full_name text,
ADD COLUMN IF NOT EXISTS email text,
ADD COLUMN IF NOT EXISTS phone text,
ADD COLUMN IF NOT EXISTS location text,
ADD COLUMN IF NOT EXISTS years_experience text,
ADD COLUMN IF NOT EXISTS skills text,
ADD COLUMN IF NOT EXISTS expected_salary text,
ADD COLUMN IF NOT EXISTS cv_url text,
ADD COLUMN IF NOT EXISTS employer_reply text;

-- Create storage bucket for CV uploads
INSERT INTO storage.buckets (id, name, public)
VALUES ('applications-cv', 'applications-cv', false)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for applications-cv bucket
CREATE POLICY "Applicants can upload their own CV"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'applications-cv' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Applicants can view their own CV"
ON storage.objects FOR SELECT
USING (bucket_id = 'applications-cv' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Employers can view applicant CVs for their jobs"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'applications-cv' AND 
  EXISTS (
    SELECT 1 FROM job_applications ja
    JOIN jobs j ON ja.job_id = j.id
    WHERE j.user_id = auth.uid()
    AND (storage.foldername(name))[1] = ja.user_id::text
  )
);