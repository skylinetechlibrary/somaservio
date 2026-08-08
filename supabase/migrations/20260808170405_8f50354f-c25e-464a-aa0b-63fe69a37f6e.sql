-- Server-side ownership stamping: the client can never claim a different uploader,
-- and published_as always matches where the content actually lives.
CREATE OR REPLACE FUNCTION public.stamp_content_publish_ownership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school uuid;
BEGIN
  IF TG_TABLE_NAME = 'videos' THEN
    v_school := COALESCE(NEW.school_id, NEW.published_school_id);
    NEW.published_school_id := v_school;
    NEW.school_id := v_school;
  ELSE
    v_school := NEW.published_school_id;
  END IF;

  -- Reuse the existing published_as vocabulary: user | school | exam_board | provider
  IF v_school IS NOT NULL THEN
    NEW.published_as := 'school';
  ELSIF COALESCE(NEW.published_as, '') NOT IN ('exam_board', 'provider') THEN
    NEW.published_as := 'user';
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Uploader identity is taken from the session, never from the payload.
    IF auth.uid() IS NOT NULL THEN
      NEW.owner_user_id := auth.uid();
    ELSE
      NEW.owner_user_id := COALESCE(NEW.owner_user_id,
        CASE WHEN TG_TABLE_NAME = 'videos' THEN NEW.user_id ELSE NEW.uploader_id END);
    END IF;
  ELSE
    -- Creator attribution is permanent; only admins may correct it.
    IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
       AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
      NEW.owner_user_id := OLD.owner_user_id;
    END IF;
    IF NEW.owner_user_id IS NULL THEN
      NEW.owner_user_id := OLD.owner_user_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stamp_publish_ownership_resources ON public.resources;
CREATE TRIGGER stamp_publish_ownership_resources
BEFORE INSERT OR UPDATE ON public.resources
FOR EACH ROW EXECUTE FUNCTION public.stamp_content_publish_ownership();

DROP TRIGGER IF EXISTS stamp_publish_ownership_videos ON public.videos;
CREATE TRIGGER stamp_publish_ownership_videos
BEFORE INSERT OR UPDATE ON public.videos
FOR EACH ROW EXECUTE FUNCTION public.stamp_content_publish_ownership();

-- Backfill existing rows (no content is moved between profiles and schools).
UPDATE public.resources
   SET owner_user_id = COALESCE(owner_user_id, uploader_id, uploaded_by_user_id),
       published_as  = CASE
                         WHEN published_school_id IS NOT NULL THEN 'school'
                         WHEN published_as IN ('exam_board', 'provider') THEN published_as
                         ELSE 'user'
                       END
 WHERE owner_user_id IS NULL
    OR published_as IS NULL
    OR (published_school_id IS NOT NULL AND published_as <> 'school');

UPDATE public.videos
   SET owner_user_id = COALESCE(owner_user_id, user_id),
       published_school_id = COALESCE(published_school_id, school_id),
       published_as = CASE
                        WHEN COALESCE(school_id, published_school_id) IS NOT NULL THEN 'school'
                        WHEN published_as IN ('exam_board', 'provider') THEN published_as
                        ELSE 'user'
                      END
 WHERE owner_user_id IS NULL
    OR published_as IS NULL
    OR published_school_id IS DISTINCT FROM COALESCE(published_school_id, school_id)
    OR (COALESCE(school_id, published_school_id) IS NOT NULL AND published_as <> 'school');