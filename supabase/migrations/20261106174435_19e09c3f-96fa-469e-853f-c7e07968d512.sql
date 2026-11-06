CREATE OR REPLACE FUNCTION public.notify_on_application_status_change()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  job_title_text TEXT;
  status_message TEXT;
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    SELECT job_title INTO job_title_text FROM jobs WHERE id = NEW.job_id;
    job_title_text := COALESCE(job_title_text, 'this position');
    CASE NEW.status
      WHEN 'under review' THEN status_message := 'Your application for ' || job_title_text || ' is being reviewed';
      WHEN 'shortlisted' THEN status_message := 'Congratulations! You have been shortlisted for this position. (' || job_title_text || ')';
      WHEN 'interview' THEN status_message := 'You have been invited for an interview. Check your application for details. (' || job_title_text || ')';
      WHEN 'accepted' THEN status_message := 'Congratulations! Your application for ' || job_title_text || ' has been accepted';
      WHEN 'rejected' THEN status_message := 'Unfortunately, your application was not successful. Thank you for your interest. (' || job_title_text || ')';
      ELSE status_message := 'Your application status for ' || job_title_text || ' has been updated to ' || NEW.status;
    END CASE;
    INSERT INTO notifications (user_id, type, related_id, related_type, message)
    VALUES (NEW.user_id, 'application_status', NEW.id, 'job_application', status_message);
  END IF;
  RETURN NEW;
END;
$function$;