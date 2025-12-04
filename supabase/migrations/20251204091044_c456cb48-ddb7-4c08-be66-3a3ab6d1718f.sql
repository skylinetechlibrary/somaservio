-- Fix the notify_followers_on_upload function to handle different table schemas
CREATE OR REPLACE FUNCTION public.notify_followers_on_upload()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  follower_record RECORD;
  uploader_name TEXT;
  uploader_user_id UUID;
BEGIN
  -- Determine the uploader ID based on which column exists in the table
  -- For videos table: user_id
  -- For resources table: uploader_id or uploaded_by_user_id
  IF TG_TABLE_NAME = 'videos' THEN
    uploader_user_id := NEW.user_id;
  ELSIF TG_TABLE_NAME = 'resources' THEN
    uploader_user_id := COALESCE(NEW.uploader_id, NEW.uploaded_by_user_id);
  ELSE
    -- Fallback: try to get any available user id field
    uploader_user_id := NULL;
  END IF;

  -- Exit if we couldn't determine the uploader
  IF uploader_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Get uploader name
  SELECT COALESCE(first_name || ' ' || last_name, email) INTO uploader_name
  FROM profiles
  WHERE id = uploader_user_id;

  -- Insert notifications for all followers
  FOR follower_record IN 
    SELECT follower_id FROM followers WHERE following_id = uploader_user_id
  LOOP
    INSERT INTO notifications (user_id, type, related_id, related_type, message)
    VALUES (
      follower_record.follower_id,
      'upload',
      NEW.id,
      TG_TABLE_NAME,
      uploader_name || ' uploaded new content'
    );
  END LOOP;

  RETURN NEW;
END;
$function$;