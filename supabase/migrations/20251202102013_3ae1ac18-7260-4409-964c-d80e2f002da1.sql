-- Fix search_path for the new function (use CREATE OR REPLACE to update it)
CREATE OR REPLACE FUNCTION update_job_seeker_profile_updated_at()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;