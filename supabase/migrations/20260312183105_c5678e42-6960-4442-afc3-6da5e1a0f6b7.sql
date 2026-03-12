
-- Add status column to schools table (matching service_providers pattern)
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';

-- Update existing schools to 'approved' so they aren't broken
UPDATE public.schools SET status = 'approved' WHERE status = 'pending';

-- Admin RLS policy for schools (SELECT, UPDATE, DELETE)
CREATE POLICY "Admins can view all schools"
ON public.schools FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update all schools"
ON public.schools FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete all schools"
ON public.schools FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Trigger: Notify all admins when a new service provider is submitted
CREATE OR REPLACE FUNCTION public.notify_admins_on_new_provider()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  admin_record RECORD;
  submitter_name TEXT;
BEGIN
  SELECT COALESCE(first_name || ' ' || last_name, 'A user') INTO submitter_name
  FROM profiles WHERE id = NEW.user_id;

  FOR admin_record IN 
    SELECT user_id FROM user_roles WHERE role = 'admin'
  LOOP
    INSERT INTO notifications (user_id, type, message, related_id, related_type)
    VALUES (
      admin_record.user_id,
      'admin_review',
      submitter_name || ' submitted a new service provider: ' || NEW.business_name,
      NEW.id,
      'service_provider'
    );
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_admins_new_provider ON public.service_providers;
CREATE TRIGGER trigger_notify_admins_new_provider
AFTER INSERT ON public.service_providers
FOR EACH ROW
EXECUTE FUNCTION public.notify_admins_on_new_provider();

-- Trigger: Notify all admins when a new school is submitted
CREATE OR REPLACE FUNCTION public.notify_admins_on_new_school()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  admin_record RECORD;
  submitter_name TEXT;
BEGIN
  SELECT COALESCE(first_name || ' ' || last_name, 'A user') INTO submitter_name
  FROM profiles WHERE id = NEW.owner_id;

  FOR admin_record IN 
    SELECT user_id FROM user_roles WHERE role = 'admin'
  LOOP
    INSERT INTO notifications (user_id, type, message, related_id, related_type)
    VALUES (
      admin_record.user_id,
      'admin_review',
      submitter_name || ' submitted a new school: ' || NEW.name,
      NEW.id,
      'school'
    );
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_admins_new_school ON public.schools;
CREATE TRIGGER trigger_notify_admins_new_school
AFTER INSERT ON public.schools
FOR EACH ROW
EXECUTE FUNCTION public.notify_admins_on_new_school();

-- Trigger: Notify provider/school owner when status changes
CREATE OR REPLACE FUNCTION public.notify_on_provider_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO notifications (user_id, type, message, related_id, related_type)
    VALUES (
      NEW.user_id,
      'provider_status',
      CASE NEW.status
        WHEN 'approved' THEN 'Your service provider "' || NEW.business_name || '" has been approved! You can now access your dashboard.'
        WHEN 'rejected' THEN 'Your service provider "' || NEW.business_name || '" has been rejected.'
        WHEN 'suspended' THEN 'Your service provider "' || NEW.business_name || '" has been suspended.'
        ELSE 'Your service provider status has been updated to ' || NEW.status
      END,
      NEW.id,
      'service_provider'
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_provider_status ON public.service_providers;
CREATE TRIGGER trigger_notify_provider_status
AFTER UPDATE ON public.service_providers
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_provider_status_change();

CREATE OR REPLACE FUNCTION public.notify_on_school_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO notifications (user_id, type, message, related_id, related_type)
    VALUES (
      NEW.owner_id,
      'school_status',
      CASE NEW.status
        WHEN 'approved' THEN 'Your school "' || NEW.name || '" has been approved! You can now access your dashboard.'
        WHEN 'rejected' THEN 'Your school "' || NEW.name || '" application has been rejected.'
        WHEN 'suspended' THEN 'Your school "' || NEW.name || '" has been suspended.'
        ELSE 'Your school status has been updated to ' || NEW.status
      END,
      NEW.id,
      'school'
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_notify_school_status ON public.schools;
CREATE TRIGGER trigger_notify_school_status
AFTER UPDATE ON public.schools
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_school_status_change();
