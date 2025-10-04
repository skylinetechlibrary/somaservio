-- Add download limit column to resources table
ALTER TABLE public.resources 
ADD COLUMN IF NOT EXISTS download_limit INTEGER DEFAULT NULL;

COMMENT ON COLUMN public.resources.download_limit IS 'Maximum number of times a user can download this resource. NULL means unlimited';

-- Create a function to check if user can download a resource
CREATE OR REPLACE FUNCTION public.can_download_resource(_user_id uuid, _resource_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _download_limit INTEGER;
  _user_downloads INTEGER;
BEGIN
  -- Get the download limit for this resource
  SELECT download_limit INTO _download_limit
  FROM public.resources
  WHERE id = _resource_id;
  
  -- If no limit set, allow download
  IF _download_limit IS NULL THEN
    RETURN true;
  END IF;
  
  -- Count how many times this user has downloaded this resource
  SELECT COUNT(*) INTO _user_downloads
  FROM public.downloads
  WHERE user_id = _user_id AND resource_id = _resource_id;
  
  -- Check if under limit
  RETURN _user_downloads < _download_limit;
END;
$$;