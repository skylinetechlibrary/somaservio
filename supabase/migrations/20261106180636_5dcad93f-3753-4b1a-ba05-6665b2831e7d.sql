CREATE OR REPLACE FUNCTION public.notify_on_application_reply()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _title text;
BEGIN
  IF NEW.employer_reply IS DISTINCT FROM OLD.employer_reply
     AND NULLIF(btrim(NEW.employer_reply), '') IS NOT NULL THEN
    SELECT job_title INTO _title FROM public.jobs WHERE id = NEW.job_id;
    INSERT INTO public.notifications (user_id, type, related_id, related_type, message)
    VALUES (NEW.user_id, 'application_reply', NEW.id, 'job_application',
      'Employer reply for "' || COALESCE(_title, 'your job application') || '": ' || btrim(NEW.employer_reply));
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_on_application_reply() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_application_reply_changed
AFTER UPDATE OF employer_reply ON public.job_applications
FOR EACH ROW EXECUTE FUNCTION public.notify_on_application_reply();