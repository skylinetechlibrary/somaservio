CREATE OR REPLACE FUNCTION public.prevent_consecutive_school_reviews()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  last_user uuid;
BEGIN
  SELECT user_id INTO last_user
  FROM public.school_reviews
  WHERE school_id = NEW.school_id
  ORDER BY created_at DESC
  LIMIT 1;

  IF last_user IS NOT NULL AND last_user = NEW.user_id THEN
    RAISE EXCEPTION 'You already submitted the latest review. Please wait until another community member posts a review before submitting another one.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_consecutive_school_reviews_trg ON public.school_reviews;
CREATE TRIGGER prevent_consecutive_school_reviews_trg
BEFORE INSERT ON public.school_reviews
FOR EACH ROW EXECUTE FUNCTION public.prevent_consecutive_school_reviews();