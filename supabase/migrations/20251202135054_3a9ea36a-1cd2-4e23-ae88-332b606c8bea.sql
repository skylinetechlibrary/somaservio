-- Add new contact fields to jobs table
ALTER TABLE public.jobs 
ADD COLUMN IF NOT EXISTS phone_numbers text[] DEFAULT NULL,
ADD COLUMN IF NOT EXISTS emails text[] DEFAULT NULL,
ADD COLUMN IF NOT EXISTS contact_instructions text DEFAULT NULL;

-- Create function to notify employer on new application
CREATE OR REPLACE FUNCTION public.notify_on_job_application()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  SELECT COALESCE(first_name || ' ' || last_name, email) INTO applicant_name
  FROM profiles
  WHERE id = NEW.user_id;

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
$$;

-- Create trigger for new job applications
DROP TRIGGER IF EXISTS on_job_application_created ON job_applications;
CREATE TRIGGER on_job_application_created
  AFTER INSERT ON job_applications
  FOR EACH ROW EXECUTE FUNCTION notify_on_job_application();

-- Create function to notify applicant on status change
CREATE OR REPLACE FUNCTION public.notify_on_application_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  job_title_text TEXT;
  status_message TEXT;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    -- Get job title
    SELECT job_title INTO job_title_text
    FROM jobs
    WHERE id = NEW.job_id;

    -- Generate status message
    CASE NEW.status
      WHEN 'under review' THEN status_message := 'Your application for ' || job_title_text || ' is being reviewed';
      WHEN 'shortlisted' THEN status_message := 'You have been shortlisted for ' || job_title_text;
      WHEN 'interview' THEN status_message := 'Interview scheduled for ' || job_title_text;
      WHEN 'accepted' THEN status_message := 'Congratulations! Your application for ' || job_title_text || ' has been accepted';
      WHEN 'rejected' THEN status_message := 'Your application for ' || job_title_text || ' was not successful';
      ELSE status_message := 'Your application status for ' || job_title_text || ' has been updated to ' || NEW.status;
    END CASE;

    -- Notify applicant
    INSERT INTO notifications (user_id, type, related_id, related_type, message)
    VALUES (
      NEW.user_id,
      'application_status',
      NEW.id,
      'job_application',
      status_message
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger for application status changes
DROP TRIGGER IF EXISTS on_application_status_changed ON job_applications;
CREATE TRIGGER on_application_status_changed
  AFTER UPDATE ON job_applications
  FOR EACH ROW EXECUTE FUNCTION notify_on_application_status_change();