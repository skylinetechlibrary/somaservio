
CREATE OR REPLACE FUNCTION public.enforce_one_school_per_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.owner_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.schools WHERE owner_id = NEW.owner_id AND id <> NEW.id
  ) THEN
    RAISE EXCEPTION 'Each account can only own one school'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_one_school_per_owner_trg ON public.schools;
CREATE TRIGGER enforce_one_school_per_owner_trg
BEFORE INSERT ON public.schools
FOR EACH ROW EXECUTE FUNCTION public.enforce_one_school_per_owner();
