
-- Backfill missing school_code using a unique 6-char uppercase slug prefix
DO $$
DECLARE
  r RECORD;
  base TEXT;
  candidate TEXT;
  suffix INT;
BEGIN
  FOR r IN SELECT id, slug FROM public.schools WHERE school_code IS NULL AND slug IS NOT NULL LOOP
    base := LEFT(UPPER(REGEXP_REPLACE(r.slug, '[^a-zA-Z0-9]', '', 'g')), 6);
    IF base IS NULL OR base = '' THEN base := 'SCH'; END IF;
    candidate := base;
    suffix := 1;
    WHILE EXISTS (SELECT 1 FROM public.schools WHERE school_code = candidate) LOOP
      suffix := suffix + 1;
      candidate := LEFT(base, 5) || suffix::text;
    END LOOP;
    UPDATE public.schools SET school_code = candidate WHERE id = r.id;
  END LOOP;
END $$;

-- Trigger to auto-generate school_code on insert if not provided
CREATE OR REPLACE FUNCTION public.ensure_school_code()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base TEXT;
  candidate TEXT;
  suffix INT;
BEGIN
  IF NEW.school_code IS NOT NULL AND NEW.school_code <> '' THEN
    NEW.school_code := UPPER(NEW.school_code);
    RETURN NEW;
  END IF;
  base := LEFT(UPPER(REGEXP_REPLACE(COALESCE(NEW.slug, NEW.name, 'sch'), '[^a-zA-Z0-9]', '', 'g')), 6);
  IF base IS NULL OR base = '' THEN base := 'SCH'; END IF;
  candidate := base;
  suffix := 1;
  WHILE EXISTS (SELECT 1 FROM public.schools WHERE school_code = candidate) LOOP
    suffix := suffix + 1;
    candidate := LEFT(base, 5) || suffix::text;
  END LOOP;
  NEW.school_code := candidate;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS schools_ensure_code ON public.schools;
CREATE TRIGGER schools_ensure_code
  BEFORE INSERT ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.ensure_school_code();
